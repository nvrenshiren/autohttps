//! 手动 HTTP-01 预检。只接收持久化挑战，地址由域名和 token 构造。
use crate::domain::enums::{ChallengeStatus, ValidationMethod};
use crate::domain::error::{CoreError, CoreResult, ErrorCode};
use crate::persistence::entities::challenges;
use http_body_util::{BodyExt, Empty, Limited};
use hyper::{body::Bytes, header::LOCATION, Request, StatusCode};
use hyper_rustls::HttpsConnectorBuilder;
use hyper_util::client::legacy::{connect::HttpConnector, Client};
use hyper_util::rt::TokioExecutor;
use std::{net::IpAddr, time::Duration};
use url::Url;

pub(super) fn validate_token(token: &str) -> CoreResult<()> {
    if token.is_empty()
        || !token
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
    {
        return Err(CoreError::validation("HTTP-01 验证文件名无效"));
    }
    Ok(())
}

pub(super) async fn check(host: &str, ch: &challenges::Model) -> CoreResult<()> {
    if ch.validation_method != ValidationMethod::Http01Manual
        || ch.status != ChallengeStatus::AwaitingManual
    {
        return Err(CoreError::new(
            ErrorCode::ChallengeNotAwaitingManual,
            "只有等待手动上传的 HTTP-01 挑战可以预检",
        ));
    }
    let token = ch
        .http_file_path
        .as_deref()
        .and_then(|p| p.strip_prefix("/.well-known/acme-challenge/"))
        .ok_or_else(|| CoreError::validation("缺少验证文件路径"))?;
    validate_token(token)?;
    let expected = ch
        .http_file_content
        .as_deref()
        .filter(|s| !s.is_empty())
        .ok_or_else(|| CoreError::validation("缺少验证文件内容"))?;
    let url = Url::parse(&format!("http://{host}/.well-known/acme-challenge/{token}"))
        .map_err(|_| CoreError::validation("验证地址无效"))?;
    if !url.domain().is_some_and(|d| d.eq_ignore_ascii_case(host)) {
        return Err(CoreError::validation("请使用公网域名进行 HTTP-01 验证"));
    }
    tokio::time::timeout(Duration::from_secs(12), probe(url, expected))
        .await
        .map_err(|_| CoreError::validation("预检超过 12 秒，请检查 DNS、80 端口及防火墙"))?
}

// 禁止内网、回环、链路本地及保留网段。只把检查过的地址交给连接器，避免二次解析。
fn public_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v) => {
            !v.is_private()
                && !v.is_loopback()
                && !v.is_link_local()
                && !v.is_documentation()
                && !matches!(
                    v.octets(),
                    [0 | 224..=255, ..]
                        | [100, 64..=127, ..]
                        | [192, 0, 0, _]
                        | [192, 88, 99, _]
                        | [198, 18..=19, ..]
                )
        }
        IpAddr::V6(v) => {
            matches!(v.segments()[0], 0x2000..=0x3fff)
                && !matches!(
                    v.segments(),
                    [0x2001, 0..=0x1ff | 0xdb8, ..] | [0x2002, ..] | [0x3fff, 0..=0xfff, ..]
                )
        }
    }
}

fn redirect(origin: &Url, current: &Url, location: &str) -> CoreResult<Url> {
    let next = current
        .join(location)
        .map_err(|_| CoreError::validation("网站返回了无效跳转地址"))?;
    if !matches!(next.scheme(), "http" | "https")
        || next.domain() != origin.domain()
        || next.port().is_some()
        || !next.username().is_empty()
        || next.password().is_some()
    {
        return Err(CoreError::validation(
            "预检仅跟随同域名的标准 HTTP / HTTPS 跳转，请让验证目录直接返回文件",
        ));
    }
    Ok(next)
}

async fn probe(origin: Url, expected: &str) -> CoreResult<()> {
    let host = origin
        .domain()
        .ok_or_else(|| CoreError::validation("验证域名无效"))?;
    let addresses: Vec<_> = tokio::net::lookup_host((host, 0))
        .await
        .map_err(|e| CoreError::validation(format!("无法解析域名 {host}，请检查 DNS 记录。{e}")))?
        .filter(|addr| public_ip(addr.ip()))
        .collect();
    if addresses.is_empty() {
        return Err(CoreError::validation(format!(
            "{host} 未解析到公网地址，请检查 DNS 或代理的 Fake IP 设置"
        )));
    }
    fetch(&origin, host, addresses, expected).await
}

async fn fetch(
    origin: &Url,
    host: &str,
    addresses: Vec<std::net::SocketAddr>,
    expected: &str,
) -> CoreResult<()> {
    let resolver = tower::service_fn(move |_| {
        std::future::ready(Ok::<_, std::io::Error>(addresses.clone().into_iter()))
    });
    let mut http = HttpConnector::new_with_resolver(resolver);
    http.enforce_http(false);
    let connector = HttpsConnectorBuilder::new()
        .with_native_roots()
        .map_err(|e| CoreError::internal(format!("无法加载系统根证书。{e}")))?
        .https_or_http()
        .enable_http1()
        .wrap_connector(http);
    let client = Client::builder(TokioExecutor::new()).build::<_, Empty<Bytes>>(connector);
    let mut url = origin.clone();
    for _ in 0..=10 {
        let req = Request::get(url.as_str())
            .header("cache-control", "no-cache")
            .body(Empty::new())
            .map_err(|_| CoreError::validation("验证地址格式错误"))?;
        let response = client.request(req).await.map_err(|e| {
            use std::error::Error;
            let mut cause: &dyn Error = &e;
            while let Some(inner) = cause.source() {
                cause = inner;
            }
            let hint = if url.scheme() == "https" {
                "请检查 HTTPS 证书或取消验证目录的跳转"
            } else {
                "请检查 80 端口和网站服务"
            };
            CoreError::validation(format!("无法读取 {host} 的验证文件，{hint}。{cause}"))
        })?;
        let status = response.status();
        if matches!(status.as_u16(), 301 | 302 | 303 | 307 | 308) {
            let location = response
                .headers()
                .get(LOCATION)
                .and_then(|v| v.to_str().ok())
                .ok_or_else(|| CoreError::validation(format!("HTTP {status} 缺少有效跳转地址")))?;
            url = redirect(origin, &url, location)?;
            continue;
        }
        if status != StatusCode::OK {
            let hint = match status.as_u16() {
                404 => "未找到文件，请检查网站根目录、文件名和扩展名",
                401 | 403 => "访问被拒绝，请检查目录权限、登录限制或防火墙",
                _ => "请检查网站服务和反向代理配置",
            };
            return Err(CoreError::validation(format!("HTTP {status}，{hint}")));
        }
        let body = Limited::new(response.into_body(), 8192)
            .collect()
            .await
            .map_err(|e| CoreError::validation(format!("读取验证文件失败（上限 8 KiB）。{e}")))?
            .to_bytes();
        return verify_body(&body, expected);
    }
    Err(CoreError::validation(
        "网站跳转超过 10 次，请检查重定向规则",
    ))
}

fn verify_body(body: &[u8], expected: &str) -> CoreResult<()> {
    if body.trim_ascii_end() != expected.as_bytes() {
        return Err(CoreError::validation(
            "HTTP 200，但内容与本次验证文件不符。请上传最新文件并检查首页重写或 CDN 缓存",
        ));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    // 以测试专用地址运行本地 HTTP 服务，不依赖 DNS 或真实 CA。
    #[tokio::test]
    async fn http_response_must_match_both_status_and_content() {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        for (status, body, error) in [
            ("200 OK", "token.key", None),
            ("200 OK", "index", Some("不符")),
            ("403 Forbidden", "token.key", Some("403")),
            ("404 Not Found", "token.key", Some("404")),
        ] {
            let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
            let addr = listener.local_addr().unwrap();
            let url = Url::parse(&format!(
                "http://test.example:{}/.well-known/acme-challenge/token",
                addr.port()
            ))
            .unwrap();
            let server = tokio::spawn(async move {
                let (mut stream, _) = listener.accept().await.unwrap();
                let mut req = Vec::new();
                while !req.ends_with(b"\r\n\r\n") {
                    req.push(stream.read_u8().await.unwrap());
                }
                assert!(req.starts_with(b"GET /.well-known/acme-challenge/token HTTP/1.1"));
                let response = format!(
                    "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                    body.len()
                );
                stream.write_all(response.as_bytes()).await.unwrap();
            });
            let result = tokio::time::timeout(
                Duration::from_secs(3),
                fetch(&url, "test.example", vec![addr], "token.key"),
            )
            .await
            .unwrap();
            server.await.unwrap();
            match error {
                None => result.unwrap(),
                Some(needle) => assert!(result.unwrap_err().message.contains(needle)),
            }
        }
    }

    #[test]
    fn file_contract() {
        assert!(validate_token("a9_-Z").is_ok());
        for bad in ["", "../file", "a?b", "a%2Fb", "a.txt"] {
            assert!(validate_token(bad).is_err());
        }
        assert!(verify_body(b"token.key\r\n", "token.key").is_ok());
        for bad in ["<html>", " token.key", "token.old", ""] {
            assert!(verify_body(bad.as_bytes(), "token.key").is_err());
        }
    }
    #[test]
    fn restrict_destinations() {
        for ip in [
            "127.0.0.1",
            "192.168.0.1",
            "169.254.169.254",
            "::ffff:127.0.0.1",
            "::1",
            "fc00::1",
            "198.18.0.1",
        ] {
            assert!(!public_ip(ip.parse().unwrap()));
        }
        assert!(public_ip("8.8.8.8".parse().unwrap()));
        let base = Url::parse("http://test.example/file").unwrap();
        assert!(redirect(&base, &base, "https://test.example/file").is_ok());
        for dest in [
            "//other.example",
            "http://127.0.0.1",
            "http://test.example:8080",
            "file:///tmp",
        ] {
            assert!(redirect(&base, &base, dest).is_err());
        }
    }
}

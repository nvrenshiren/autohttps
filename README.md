<div align="center">

<img src="assets/icon.svg" width="88" height="88" alt="" />

# 证书匣 (autohttps)

**一处查看证书到期日、续签结果和待验证的域名**

![Rust](https://img.shields.io/badge/Rust-1.88%2B%20MSRV-CE412B?logo=rust&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-38BDF8?logo=tailwindcss&logoColor=white)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-555)

**中文** · [English](README.en.md) · [桌面目录、开发命令与编译配置](docs/development/desktop.md)

在桌面上管理公网和内网证书，或在服务器上运行证书匣，通过浏览器跟踪多个域名的签发与续签。

</div>

![证书匣的证书概览，列出到期提醒、续签失败和待签发域名](docs/screenshots/zhengshuxia.png)

*证书概览使用示例域名和模拟数据。*

## 选择验证方式

服务器版可通过 Webroot 自动完成 HTTP-01 验证。使用文件上传或 DNS TXT 记录时，续签任务会等待你完成验证。签发后导出证书，再将它部署到实际使用的服务。

## Windows 预发行版与验签

在 [GitHub Releases](https://github.com/nvrenshiren/autohttps/releases) 选择标为 Pre-release 的 Windows x64 便携版。配有 `.sig` 的版本可用[固定公钥](tools/signing/autohttps.pub)核对文件和版本。历史预览版可能没有签名文件。

[Code signing policy / 代码签名策略](docs/code-signing.md) · [隐私说明](docs/privacy.md)。SignPath Foundation 接入尚未获批，当前预览版不提供 Windows 发布者签名。

---

## ✨ 特性

- **两种签发方式**
  - **ACME 公共 CA**(Let's Encrypt 等):账户注册、**HTTP-01 文件验证**、**DNS-01 域名验证**。服务器版还支持 **Webroot 自动验证**。
  - **自签根 CA**:创建 / 导入根 CA,为内网 / 本地开发统一签发可信证书,导出根 CA 供客户端信任。
- **证书全生命周期**:签发 → 有效 → 到期 → 续签 / 重试 / 吊销 / 删除 / 导出(叶子 / 证书链 / 私钥,私钥导出带风险确认)。
- **省心自动化**:启动即全量扫描;到期前按策略**自动续签**;进程崩溃后启动自恢复,任务不卡死。
- **实时可见**:总览首屏三指标(总数 / 即将到期 / 失败)+ 待处理清单 + 红点;SSE 实时推送,状态一变界面就刷新。
- **两种运行形态,一套前端**
  - **桌面形态**(Tauri):1120×760 窗口、可折叠侧栏 + 系统托盘常驻、关窗不退出、开机自启、托盘红点角标。
  - **服务器形态**:前台服务器进程 + 浏览器 Web UI;可由操作系统服务管理器托管,保持长期运行。
- **数据安全**:私钥 / ACME 账户密钥 / 根 CA 私钥经 [age](https://github.com/FiloSottile/age) 加密静态存储,数据库内只存引用、绝不明文,日志脱敏。

---

## 🚀 快速开始

证书匣原名 `autohttps`。升级时可继续使用原有数据目录、环境变量和 WebDAV 备份路径。

前置:Rust 1.88+、Node.js 20.19+ 或 22.12+。

```bash
# 1) 构建前端(产物内嵌进可执行文件)
cd frontend && npm ci && npm run build && cd ..

# 服务器形态:浏览器访问 Web UI
cargo run -p server          # → http://127.0.0.1:8443

# 桌面形态:800×600 窗口 + 系统托盘
cargo run -p desktop
```

环境变量:`AUTOHTTPS_ADDR`(监听地址,默认 `127.0.0.1:8443`)· `AUTOHTTPS_DATA_DIR`(数据目录,默认 `./data`)· `AUTOHTTPS_ACME_CA_CERT`(测试用:信任自定义 ACME CA 根证书)。

### 用真实 CA 签发

签发公共证书时把 ACME directory 指向真实 CA 即可,例如 Let's Encrypt:`https://acme-v02.api.letsencrypt.org/directory`。

### HTTP-01 文件验证

1. 在「域名管理」新增或编辑域名，选择「HTTP-01 文件验证」。桌面版原有的 HTTP-01 域名自动按文件验证处理，无需重新添加。通配符域名请选择「DNS-01 域名验证」。
2. 签发、续签或重试后打开「查看验证」，下载本次文件，按向导显示的路径上传到网站根目录下的 `/.well-known/acme-challenge/`。保留原文件名和内容，不添加扩展名。
3. 选择「我已上传，开始预检」。当前实例通过 HTTP 访问网站，比对文件内容。失败时可修正并重复预检，期间不会通知 CA 开始校验。请确保 DNS 解析到公网地址，验证路径能从 80 端口访问。预检只跟随同域标准端口的 HTTP / HTTPS 跳转，HTTPS 证书须受本机信任。
4. 预检通过后点「提交 CA 验证」。后端会再次检查文件。预检仅代表当前实例的访问结果，最终以 CA 校验为准。验证通过后可删除远端文件。重试生成新挑战时，请重新下载。

手动模式下，自动续签任务也会等待人工操作。重启后可从证书详情回到完整的待确认订单。选择「DNS-01 域名验证」时，请按向导添加 TXT 记录，在「预检 TXT 记录」通过后提交 CA。

### Webroot 自动验证（仅服务器版）

在域名新增或编辑界面选择「Webroot 自动验证」，填写服务器上已存在的网站根目录绝对路径，例如 `/var/www/example.com`。服务进程需有目录写入权限，网站应能通过 80 端口提供验证文件。程序仅在该目录下创建 `.well-known/acme-challenge/` 并写入验证文件。

旧版服务器配置缺少根目录时，请先编辑域名补全。程序在创建订单前重新检查目录，缺失或无效时会停止任务，不会回退到临时目录。

---

## 🏛 架构

**一套 Rust 核心 + 一套 React 前端**,两形态共享,差异仅在「外壳」。前端**始终且只**经 HTTP + SSE 通信;桌面形态在进程内内嵌同一 axum 服务(仅回环),两形态挂载**同一** Router —— 契约只定义一次(方案 A)。

```
crates/
  core/      领域核心:5 台状态机枚举(单一真相)· SQLite 持久化(SeaORM)· ACME 客户端
             · 自签 CA(rcgen)· age 敏感数据存储 · 任务队列 + 执行器 · 到期扫描器
  api/       传输契约:axum Router(REST + 全局 SSE /events)· DTO · 内嵌 SPA
  server/    服务器形态进程(bin,前台运行)
  desktop/   桌面形态 Tauri v2 壳(bin,内嵌 api/core)
frontend/    React 19 + Vite + TypeScript,两形态共用;经 react-query 打 /api
docs/        prd(需求契约)· architecture(DB / API 契约)· design(设计系统)
```

**任务队列即 SQLite 表**(天然持久化 + 崩溃可恢复);**枚举单一真相**定义在 `core`、导出到前端;敏感数据只存 `*_ref`,密文落数据目录。

---

## 🧪 用 Pebble 本地测 ACME

需要已安装 Go。无需真实域名 / 公网,用 Let's Encrypt 官方测试服务器 [Pebble](https://github.com/letsencrypt/pebble) 本地验证 ACME 客户端全流程:

```bash
# 在 Pebble 仓库中运行(挑战自动判过)
git clone --depth 1 https://github.com/letsencrypt/pebble && cd pebble

# Linux / macOS
PEBBLE_VA_ALWAYS_VALID=1 go run ./cmd/pebble -config test/config/pebble-config.json

# Windows PowerShell
$env:PEBBLE_VA_ALWAYS_VALID = "1"
go run ./cmd/pebble -config test/config/pebble-config.json

# Linux / macOS
AUTOHTTPS_ACME_CA_CERT=/path/to/pebble/test/certs/pebble.minica.pem cargo run -p server

# Windows PowerShell
$env:AUTOHTTPS_ACME_CA_CERT = "<pebble>\test\certs\pebble.minica.pem"
cargo run -p server
```

在 UI 里注册账户(directory 填 `https://localhost:14000/dir`)→ 在服务器版配置 Webroot 并签 ACME 证书 → 模拟 CA 自动通过 → 证书转「有效」。

---

## 🧱 技术栈

| 层 | 选型 |
| --- | --- |
| 后端 | Rust · axum · SeaORM + SQLite(WAL)· tokio · [instant-acme](https://github.com/instant-labs/instant-acme)(ACME)· [rcgen](https://github.com/rustls/rcgen)(X.509 / 自签)· [age](https://github.com/str4d/rage)(加密)· rust-embed(内嵌 SPA) |
| 桌面 | Tauri v2(tray / single-instance / autostart 插件) |
| 前端 | React 19 · Vite · TypeScript · Tailwind CSS v4 · shadcn/ui + Radix · @tanstack/react-query(服务端态)· zustand(客户端态)· react-hook-form + zod · lucide-react · sonner |

---

## 📦 当前范围

不包含证书自动部署到 nginx / apache(止于导出,由用户自行部署)、多渠道通知、Web UI 鉴权或 DNS-01 厂商 API 自动验证。

---

## 📄 License

[MIT](LICENSE)

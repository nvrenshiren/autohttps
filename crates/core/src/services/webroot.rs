//! Webroot 仅适用于服务器。桌面版按手动验证读取旧值，不改写导入的数据。
use super::CoreContext;
use crate::domain::enums::{RunMode, ValidationMethod};
use crate::domain::error::{CoreError, CoreResult, ErrorCode};
use crate::persistence::entities::http01_validation_configs as configs;
use crate::util::now_rfc3339;
use sea_orm::*;
use std::path::{Path, PathBuf};

pub(super) fn effective(
    ctx: &CoreContext,
    method: Option<ValidationMethod>,
) -> Option<ValidationMethod> {
    match (ctx.run_mode, method) {
        (RunMode::Desktop, Some(ValidationMethod::Http01)) => Some(ValidationMethod::Http01Manual),
        _ => method,
    }
}

pub(super) fn require_server(ctx: &CoreContext) -> CoreResult<()> {
    if ctx.run_mode != RunMode::Server {
        return Err(CoreError::new(
            ErrorCode::SettingNotApplicable,
            "仅服务器版支持 Webroot 自动验证",
        ));
    }
    Ok(())
}

pub(super) async fn validate(ctx: &CoreContext, raw: &str) -> CoreResult<String> {
    require_server(ctx)?;
    let path = Path::new(raw.trim());
    if !path.is_absolute() {
        return Err(CoreError::validation("请填写服务器上网站根目录的绝对路径"));
    }
    let meta = tokio::fs::metadata(path)
        .await
        .map_err(|e| CoreError::validation(format!("网站根目录不存在或无法访问。{e}")))?;
    if !meta.is_dir() {
        return Err(CoreError::validation("网站根目录必须是目录，不能是文件"));
    }
    Ok(raw.trim().to_owned())
}

pub(super) async fn configured(ctx: &CoreContext, id: &str) -> CoreResult<Option<String>> {
    require_server(ctx)?;
    Ok(configs::Entity::find_by_id(id)
        .one(&ctx.db)
        .await?
        .map(|cfg| cfg.webroot_path))
}

pub(super) async fn resolve(ctx: &CoreContext, id: &str) -> CoreResult<PathBuf> {
    let path = configured(ctx, id).await?.ok_or_else(|| {
        CoreError::new(
            ErrorCode::Http01ConfigNotFound,
            "Webroot 自动验证需要先在域名详情配置网站根目录",
        )
    })?;
    validate(ctx, &path).await.map(PathBuf::from)
}

/// 域名及验证参数在同一个事务中保存。
pub(super) async fn save(
    db: &impl ConnectionTrait,
    id: &str,
    path: String,
) -> CoreResult<configs::Model> {
    let now = now_rfc3339();
    let row = match configs::Entity::find_by_id(id).one(db).await? {
        Some(existing) => {
            let mut row = existing.into_active_model();
            row.webroot_path = Set(path);
            row.updated_at = Set(now);
            row.update(db).await?
        }
        None => {
            configs::ActiveModel {
                domain_id: Set(id.to_owned()),
                webroot_path: Set(path),
                created_at: Set(now.clone()),
                updated_at: Set(now),
            }
            .insert(db)
            .await?
        }
    };
    Ok(row)
}

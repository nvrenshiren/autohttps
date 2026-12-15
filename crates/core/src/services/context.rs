//! 服务上下文 —— 两形态 bin 在 boot 时构造,注入 api 层。
use crate::domain::enums::RunMode;
use crate::domain::events::DomainEvent;
use crate::secrets::SecretStore;
use sea_orm::DatabaseConnection;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Weak};
use tokio::sync::{Mutex, OwnedMutexGuard};

type OrderLocks = Arc<Mutex<HashMap<String, Weak<Mutex<()>>>>>;
use tokio::sync::broadcast;

/// 领域事件广播通道容量。SSE 订阅者落后即丢弃最旧(Lagged);前端重连后主动全量重取兜底
/// (common/events §5)。
const EVENT_CHANNEL_CAPACITY: usize = 256;

/// core 用例服务的运行上下文(DB + 密钥存储 + 运行形态 + 事件广播)。
#[derive(Clone)]
pub struct CoreContext {
    order_locks: OrderLocks,
    pub db: DatabaseConnection,
    pub secrets: SecretStore,
    pub data_dir: PathBuf,
    /// 运行形态 —— 运行载体探测(server / desktop),经 `GET /app-info` 暴露(SF4/DS5)。
    pub run_mode: RunMode,
    pub app_version: String,
    /// 领域事件广播源 —— core 服务经 [`CoreContext::emit`] 发出状态变更;api 订阅 → 映射为 SSE。
    pub events: broadcast::Sender<DomainEvent>,
}

impl CoreContext {
    pub fn new(
        db: DatabaseConnection,
        data_dir: PathBuf,
        run_mode: RunMode,
        app_version: String,
    ) -> Self {
        let secrets = SecretStore::new(&data_dir);
        let (events, _) = broadcast::channel(EVENT_CHANNEL_CAPACITY);
        Self {
            order_locks: Default::default(),
            db,
            secrets,
            data_dir,
            run_mode,
            app_version,
            events,
        }
    }

    // 同一订单的准备和确认串行，避免并发确认导致多次 set_ready 或 finalize。
    pub(crate) async fn lock_order(&self, task_id: &str) -> OwnedMutexGuard<()> {
        let lock = {
            let mut locks = self.order_locks.lock().await;
            locks.retain(|_, entry| entry.strong_count() > 0);
            let entry = locks.entry(task_id.to_owned()).or_default();
            entry.upgrade().unwrap_or_else(|| {
                let lock = Arc::new(Mutex::new(()));
                *entry = Arc::downgrade(&lock);
                lock
            })
        };
        lock.lock_owned().await
    }

    /// 发出一个领域事件(**尽力而为**:无 SSE 订阅者时静默丢弃,不阻塞业务)。
    pub fn emit(&self, event: DomainEvent) {
        let _ = self.events.send(event);
    }
}

//! 编译期兜底:确保 rust-embed 的内嵌目录 `frontend/dist` 存在。
//!
//! `src/embed.rs` 的 `#[derive(RustEmbed)] #[folder = "../../frontend/dist"]` 在**编译期**读取该目录;
//! fresh clone 未跑 `npm run build` 时目录不存在,proc-macro 展开会直接报 "folder does not exist"。
//! build script 先于本 crate 编译执行,这里兜底创建空目录,让 `cargo build`
//! **不依赖先跑前端构建**。真正的 SPA 产物仍由 `npm run build` 生成覆盖;缺产物时运行期回退
//! "请先构建前端" 提示(见 `embed.rs`)。
//!
//! 前端产物在 crate 目录之外。重新构建前端后必须重新嵌入，避免给包含旧页面的程序签名。

use std::path::Path;

fn main() {
    let dist = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../frontend/dist");
    println!("cargo:rerun-if-changed=build.rs");
    println!("cargo:rerun-if-changed={}", dist.display());
    if let Err(e) = std::fs::create_dir_all(&dist) {
        println!("cargo:warning=无法创建 frontend/dist 占位目录: {e}");
    }
}

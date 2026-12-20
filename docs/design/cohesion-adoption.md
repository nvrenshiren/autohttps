# 证书匣 · 逐科设计系统接入

本文件记录证书匣如何接入逐科 / whzhuke 设计系统。品牌、颜色和组件样式遵循设计系统，页面结构由产品需求和使用任务决定。

设计系统正式入口为 `D:\Work\dawi\design`，规范见其 `README.md` 与 `DESIGN.md`；业务仓库内的主题文件是供构建使用的快照。

## 主题资源

- `frontend/src/theme/cohesion-shadcn-tokens.css` 是 shadcn 浅色与深色主题的生成快照，源自设计系统的 `theme/create-shadcn-theme.mjs`。
- `frontend/src/theme/cohesion-tokens.css` 提供成功、警告、错误和信息等语义 Token，源自设计系统的 `theme/create-theme.mjs`。
- 运行时主题状态由 `frontend/src/stores/ui.ts` 管理；根节点同步 `data-theme` 与 `data-shadcn-theme`。浅色、深色和系统偏好均使用上述 Token。
- 页面与业务组件使用语义 Token，不复制基础色值或另建品牌色板。产品状态色保持独立，不用品牌色替代成功、警告或失败语义。
- 前端构建使用仓库内的主题快照，不依赖开发机上的设计系统绝对路径。设计系统更新后，应从正式配置重新生成完整快照，并核对消费侧主题。

## 组件与视觉约定

- 组件体系使用项目现有的 shadcn/ui、Radix 和 Tailwind CSS v4。优先复用 `frontend/src/components/ui/` 中的控件与语义 Token。
- 使用系统字体栈；域名、指纹、序列号、TXT 记录、路径和时间等技术值按需使用等宽字体。
- 主操作使用品牌主色，次要操作使用中性样式，危险操作使用危险语义。状态标签使用统一状态组件，分类标签不冒充生命周期状态。
- 长内容、表单、菜单、对话框、Tooltip 和 Toast 使用清晰的不透明表面。装饰效果不能干扰内容对比度或操作辨识。
- 交互保留键盘操作、可见焦点、正确标签与屏幕阅读器语义；减少动态效果偏好下不播放非必要动画。

## 页面结构与导航

- 页面、导航和信息层级根据产品需求中的功能、用户任务与平台范围确定，不以现有页面结构或路由作为模板。
- 列表可按信息密度采用清单、卡片行或表格；详情页突出当前对象及可执行的下一步，不要求各模块套用同一模板。
- 不新增 PRD 未定义的字段、统计、批量操作或状态。桌面、服务器和移动 Web 共用品牌与组件规则，仅按运行形态显示相应功能。

## 产品图标

证书匣的应用图标由绿色底、两张证书和白色收纳匣组成。产品图标用于桌面应用、系统托盘和浏览器标签页，右上角留给托盘待处理红点。

调整图形时同步维护 `assets/icon.svg` 和 `tools/render_icons.py` 的几何参数。仓库根目录运行 `python tools/render_icons.py` 生成桌面 PNG、ICO，并同步 `frontend/public/icon.svg` 和 `frontend/public/favicon-32.png`。16、24、32 像素版加宽匣口留白并放大圆章。

## 桌面窗口与多端布局

- 同步时将设计系统的 `preview/shadcn/tokens.css` 与 `tokens/tokens.css` 分别更新到上述快照。概览中的证书防伪纹使用正式 `theme/cohesion-theme.json` 的 `brand.cover` 和 Logo 色。纹理仅标识证书资产，不表示安全等级或比例。
- 顶栏按明暗主题采用逐科原色或白色 W，完整显示图形部分。主标题为“证书匣”，下方标注“逐科 / whzhuke”。
- 默认窗口为 1120 × 760，最小 800 × 600。左侧为可折叠导航，右侧为独立滚动工作区。待处理清单与常用操作并排，签发时并排选择域名和签发方式。窄屏改为单列，保留底部导航、可换行域名及带标签的日期输入。
- 仅 Tauri 主窗口隐藏系统装饰。应用顶栏空白区支持拖动，最小化、最大化、还原和关闭使用 Tauri 窗口 API。关闭沿用 Rust 的托盘逻辑。窗口权限由 `crates/desktop/capabilities/window.json` 限定到本机回环页面和主窗口。桌面端保留输入框、文本域和可编辑区域的正常选择与全选。代码、日志、错误与等宽技术值可选择复制。浏览器访问时不显示桌面操作。
- 变更后在 `frontend` 执行 `npm run build`，再在仓库根目录执行 `cargo check --locked -p desktop`。浏览器模拟可以核对界面和调用参数，真实拖动、系统缩放和托盘恢复仍需 Windows 桌面验收。

## 逐科设计系统 2.0.0 资源记录

下表记录共享项目的相对路径与原文件 SHA-256。文本为 UTF-8，按原始字节计算，不转换换行。刷新快照时同步核对来源与下表，映射及生成文件按对应主题角色复核。

| 共享来源 | 项目接入 | 来源 SHA-256 |
| --- | --- | --- |
| `preview/shadcn/tokens.css` | frontend/src/theme/cohesion-shadcn-tokens.css | `95007338049cf7088b5a51fb4dfb1485a45189b4b952baaa33ce6b0527c3dc5a` |
| `tokens/tokens.css` | frontend/src/theme/cohesion-tokens.css | `7576eeead8639a469850e4eb85fa5b89920b75f8d5369ce99eeec6f330762677` |
| `原色.png` | frontend/public/cohesion-logo-color.png | `58198d5cd74ea5fce6d3ceeb0e08cd85011b23a4f12c399760c7d583f17278cd` |
| `白色.png` | frontend/public/cohesion-logo-white.png | `6b5c6895a48a8a6d398d1fbb19bd5d9ec1fb444cb267769ab97fc7721090340f` |

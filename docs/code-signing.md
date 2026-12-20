# Code signing policy / 证书匣代码签名策略

[证书匣源码](https://github.com/nvrenshiren/autohttps)采用 [MIT](../LICENSE) 许可。请使用[官方发布页](https://github.com/nvrenshiren/autohttps/releases)，按对应版本的发布说明核对签名。项目历史名称和文件前缀为 `autohttps`。

## 当前范围

- Windows x64 本地预览对独立 EXE、NSIS 安装包和便携 ZIP 生成 [Tauri 分离签名](https://v2.tauri.app/reference/cli/#signer-sign) 与 SHA-256 清单。每份签名绑定发行版本。桌面应用尚未实现自动更新。
- [GitHub Actions 便携版工作流](../.github/workflows/portable.yml)面向独立 EXE 和便携 ZIP。旧发行文件不会自动获得签名。
- 本项目尚未获得 SignPath Foundation 批准，当前预览版无 Windows Authenticode 发布者签名。Windows 可能显示“未知发布者”。其他项目的审批和密钥不能用于本项目。
- 平台签名、Tauri 分离签名和文件摘要分别检查。分离签名确认文件和版本由本项目密钥签署，摘要用于比较文件是否一致。

## 验证下载

从可信版本的源码取得 [Minisign 公钥](../tools/signing/autohttps.pub) 和[验签脚本](../tools/signing/verify.ps1)。公钥文件 SHA-256 为 `55cfcbfe9218e4f4d371ac254a1b41be7160e477878631be57e4d2ffeb58222c`。请独立确认公钥来源，勿从待验 ZIP 中取信任根。

将下载文件与同名 `.sig` 放在一起，保留原始文件名。以下示例使用仓库根目录中的 PowerShell 7，版本参数应与目标发布标签去掉开头的 `v` 后完全相同。

```powershell
./tools/signing/verify.ps1 -File ./autohttps-windows-x86_64-v0.1.0-portable.zip -Version 0.1.0
```

脚本在 Windows 上首次运行时从[官方发行页](https://github.com/jedisct1/minisign/releases/tag/2.0.1)下载 Minisign x64 并校验固定摘要，其他系统需先安装 [Minisign](https://jedisct1.github.io/minisign/)。验签器验证签名后读取可信注释，版本缺失、重复或不匹配均会失败。可用 `Get-FileHash -Algorithm SHA256` 对照同版本清单。平台签名另用 `Get-AuthenticodeSignature` 检查。

## 本机预览

需安装项目构建工具、PowerShell 7.4+、7-Zip，并已执行 `npm run frontend:install`。项目专属加密私钥位于仓库外的 `~/.tauri/autohttps/updater.key`，同目录的 `updater.key.pub` 使用 Tauri Base64 格式，`password.dpapi` 仅供对应 Windows 用户解密。公钥必须与仓库中的文件一致。妥善保管加密备份及安全恢复材料，勿将私钥、密码、令牌或其副本添加到仓库或发行文件。

使用 `npm run desktop:signed` 构建本地预览，使用 `npm run desktop:verify` 复验。版本来自 Tauri 配置并与 Cargo 核对，输出位于 Cargo 的 `release` 根目录。保留原始程序，核对程序副本、便携包内部文件和从 NSIS 提取的程序。封装完毕再签名，最后生成并复验清单。单独的 `desktop:build` 仍用于普通开发构建。

## 审阅与审批

- 维护者 [nvrenshiren](https://github.com/nvrenshiren) 负责提交与审阅。外部变更合入前必须经维护者审查，尤其是依赖、工作流和构建脚本。
- SignPath 获批后，由维护者对每个签名请求人工审批，核对来源仓库、分支、提交、构建记录、文件及版本。所有参与者须为 GitHub 和 SignPath 启用多因素身份验证。见 [SignPath 条件](https://signpath.org/terms)和[隐私说明](privacy.md)。
- 只提交本仓库源码构建的自有应用。第三方工具、WebView2 和系统组件不作为自有程序签署。

## 自动化

GitHub 托管的 Windows runner 从锁文件构建。预发布版本为 `<项目版本>-dev.<run_number>`，通过 `TAURI_CONFIG` 写入 PE 资源。构建任务不持有签名凭据。签名任务仅在本仓库 `master` 上使用 `windows-signing` 环境，验证原始制品摘要，完成平台签名步骤后封装便携包，对最终文件签名并独立验签。只有通过验证的制品才能进入有发布权限的任务。

| 环境配置 | 类型 | 用途 |
| --- | --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY`、`TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Secret | Tauri 项目加密私钥及密码，仅在签名步骤注入 |
| `SIGNPATH_API_TOKEN` | Secret | 项目获批后配置的提交者令牌 |
| `SIGNPATH_ORGANIZATION_ID`、`SIGNPATH_PROJECT_SLUG`、`SIGNPATH_RELEASE_POLICY_SLUG` | Variable | 本项目获批的组织、项目和人工审批策略 |
| `SIGNPATH_ENABLED` | Variable | 默认关闭，完成审批与配置后设为 `true` |

按 [GitHub 来源验证说明](https://docs.signpath.io/trusted-build-systems/github)关联独立项目和仓库，创建 [windows-app-v1](../.github/signpath/windows-app-v1.xml) 配置。仅允许 ZIP 根目录的 `autohttps.exe`，产品为证书匣，产品和文件版本与请求参数一致。启用后检查 Authenticode 状态为 `Valid`、发布者为 `SignPath Foundation` 且存在时间戳。缺失配置、拒绝、超时或验签失败都会阻止发布。禁止自动降级。

当前申请范围只有已公开提供的便携版程序。若后续向公众发布 NSIS，应先确认签名范围，使用已签程序封装、核对内嵌文件，再为安装包单独申请签名，复验安装包和解包程序后再做分离签名。

## English summary

The maintainer [nvrenshiren](https://github.com/nvrenshiren) reviews external contributions and will manually approve SignPath requests. Windows portable previews use version-bound Tauri signatures when accompanied by a `.sig` file. SignPath Foundation approval has not been granted. No current preview claims Authenticode publisher verification. See the [privacy policy](privacy.md).

# 证书匣隐私说明 / Privacy policy

证书匣用于管理使用者配置的域名、证书和签发任务。桌面端通过本机回环地址访问内嵌服务。服务器端由部署者配置监听地址，应自行限制管理界面的网络访问。

- 域名、证书、账户配置、执行记录和任务日志保存在本机或自建服务器的数据目录。私钥和同步凭据使用本地加密存储。导出的文件由使用者保管，导出的明文私钥应单独保护。
- 启用公网证书签发、验证和自动续签后，程序按配置与证书机构、域名对应的 HTTP 站点及 DNS 解析服务通信。相关机构可接收申请域名、账户联系信息或验证记录。自动任务可能在后台执行。公网证书可能出现在公开的证书透明度日志中。
- 使用自建根 CA 在本地完成签发。使用 WebDAV 时，程序访问使用者配置的服务，测试连接、列出备份、上传加密快照或恢复数据。备份包含证书、数据库及密钥材料，使用单独的备份口令加密。
- 桌面端可以按设置注册开机启动项，关窗后可常驻托盘。退出托盘程序会停止桌面实例中的后台任务。
- 应用没有向维护者集中上报使用统计的功能。所选 CA、DNS 服务、站点及 WebDAV 服务各自适用其隐私政策。GitHub 下载及构建服务适用 [GitHub 隐私声明](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement)，Windows 系统和 WebView2 适用 [Microsoft 隐私声明](https://privacy.microsoft.com/privacystatement)。

## English

The application stores certificate records, task history and encrypted key material on the user's machine or self-hosted server. Public issuance, verification and scheduled renewal can contact the selected certificate authority, DNS resolvers and the relevant HTTP hosts. Public certificates may be recorded in certificate transparency logs. Local CA issuance occurs locally. Optional WebDAV transfers encrypted backups to a server selected by the user. The desktop application can start at login and continue running in the system tray. The application does not report usage analytics to the maintainer. The policies of the configured service providers, GitHub and the operating system apply to their respective services.

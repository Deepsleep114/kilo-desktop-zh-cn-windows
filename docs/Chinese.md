# Kilo Desktop 多语言版 R3

Kilo Desktop 1.0.4 Windows x64 的非官方多语言补丁。一个安装包可以切换英语、简体中文、繁体中文、法语、俄语、日语、韩语、德语、西班牙语和巴西葡萄牙语。补丁版本为 `1.0.4-intl.3`。

**[下载 R3 中文及多语言安装器](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.3/Kilo-Desktop-Multilingual-1.0.4-r3-win-x64-Setup.exe)** · [校验文件](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.3/SHA256SUMS.txt) · [源码包](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.3/Kilo-Desktop-Multilingual-1.0.4-r3-source.zip) · [发布说明](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/tag/v1.0.4-intl.3)

[English](../README.md) · [十种语言的快速说明](Languages.md) · [构建指南](Build.md) · [验证记录](Verification.md)

## R3 更新

- 打开多个窗口时，各处的语言选择器会同步显示已保存的选择。其余界面在重启后切换。
- 修订德语、俄语、韩语、法语和西班牙语共 50 条译文。删除 Conda 环境、更新全部软件包等操作涉及的 5 条授权提示也会随界面语言显示。
- 下载、构建和打包失败时，工具会清理本次创建的临时文件。构建失败会保留上一次成功构建的记录。

## 选择语言

第一次打开时，可在欢迎页左上角选择语言。进入应用后，用「设置 → 外观 → 界面语言」，也可以在设置中搜索 `Language`。更换后，重启按钮会先切换成目标语言。请先保存工作，再确认重启。取消只会暂缓本次重启，偏好仍会保留。

「跟随系统」会在启动时匹配 Windows 语言。不支持的语言回退到英语。应用内已保存的偏好优先于安装器设置。界面语言不改变模型回答、用户代码或终端输出。

![简体中文欢迎页](welcome-zh.png)

## 安装

1. 从 R2 升级时也需要原版文件。准备干净的官方 1.0.4 x64 目录，或下载 [Kilo 官方 x64 原包](https://github.com/Kilo-Org/kilo-desktop/releases/download/v1.0.4/c6f20614-KiloDesktop-1.0.4-full.nupkg)。可以直接从原包安装，无需先装英文版。保留文件名开头的 `c6f20614-`，这个版本同名无前缀的包是 ARM64。不要降级现有程序来试用补丁。
2. 核对 `SHA256SUMS.txt` 和安装器 `Kilo-Desktop-Multilingual-1.0.4-r3-win-x64-Setup.exe`。使用原包时，将原包放在安装器旁边，或点击「文件…」选择。使用原版目录时，选择包含 `resources` 的文件夹。
3. 选择语言和一个尚不存在的新目录，建议使用短路径。安装后运行 `Kilo-Intl.exe`。默认创建桌面快捷方式和开始菜单入口，默认保留官方桌面图标。安装器可能更新它创建的同名快捷方式。若要保留旧版入口，请先将旧版快捷方式另存为其他名称。

![R3 图形安装器，路径仅为示例](setup.png)

官方 x64 原包的 SHA-256 为 `2c9aaffdd9abf7a288be78ad45b84e83904b91568844e5bfcd6251f6521af069`。社区安装器和程序未签名。哈希只能检查文件是否一致。请阅读[许可说明](../NOTICE.md)和[官方条款](https://kilo.ai/terms)。

## 恢复与限制

- R1、[R2](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/tag/v1.0.4-intl.2) 和 R3 分开安装，共用 `%APPDATA%\Kilo Desktop Intl` 下的多语言版配置。保留旧版目录即可回退。先退出 R3，再运行旧版目录下的 `Kilo-Intl.exe`。旧中文版和原版的桌面配置不会自动迁移。CLI、凭据服务及部分后台服务仍可能共享。
- 本版不会接管官方更新或 URL 协议，浏览器登录可能回到原版。未提供密钥或模型额度。部分动态信息、第三方网页和诊断内容可能保留原文。译文尚未逐条经过母语审校。
- 需要恢复英文时选择 English。若界面无法操作，先退出应用，再将 `%APPDATA%\Kilo Desktop Intl\interface-language.txt` 中的单行值改为 `en-US` 或 `auto`。
- 移除时确认独立安装目录内没有个人项目，再移除该目录及对应快捷方式。多语言版配置保留。

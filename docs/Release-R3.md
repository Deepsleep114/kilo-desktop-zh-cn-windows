# Kilo Desktop Multilingual R3 · Windows x64

**Kilo Desktop 1.0.4 · Community patch 1.0.4-intl.3 · 10 languages**

**[下载 R3 安装器 · Download installer](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.3/Kilo-Desktop-Multilingual-1.0.4-r3-win-x64-Setup.exe)** · [SHA-256](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.3/SHA256SUMS.txt) · [源码 · Source ZIP](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.3/Kilo-Desktop-Multilingual-1.0.4-r3-source.zip)

## 本次更新

- 在任意窗口选好语言，其他窗口的选择器会同步显示已保存的选择。保存工作、确认重启后，菜单和正文一起切换。取消重启也会保留选择。
- 修订德语、俄语、韩语、法语和西班牙语共 50 条译文，涉及附件、书签、回收站、Git 拉取和 Conda 环境操作。
- 另外接入 5 条 Conda 授权提示，包括删除整个环境、更新所有软件包和改变软件源优先级时的提醒。
- 下载、构建或打包报错时，工具会清理本次临时文件。上一次成功构建的记录会保留。

## 安装或从 R2 升级

1. 退出旧版。准备未修改的官方 Kilo Desktop 1.0.4 Windows x64 安装目录，或下载 [Kilo 官方 x64 原包](https://github.com/Kilo-Org/kilo-desktop/releases/download/v1.0.4/c6f20614-KiloDesktop-1.0.4-full.nupkg)。保留文件名开头的 `c6f20614-`。即使已安装 R2，也需要原版文件。
2. 核对下方安装器摘要。选择原版文件及一个尚不存在的短路径，默认安装目录名为 `Kilo-Intl-1.0.4-r3`。完成后运行 `Kilo-Intl.exe`。
3. 各代多语言版共用桌面配置，已保存的语言优先。安装器可能更新已有的多语言版快捷方式。需要回退时，退出 R3，直接运行保留的 [R2](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/tag/v1.0.4-intl.2) 目录中的 `Kilo-Intl.exe`。

## What's new

Language selectors now follow the saved choice across open windows. Restart Kilo to apply it to menus and interface text. Cancelling the restart preserves the choice for next time.

R3 revises 50 translations in German, Russian, Korean, French and Spanish. Five more Conda permission warnings now appear in your selected language. Build tools clean up failed attempts and keep the last successful build available.

## Install or upgrade

Close the earlier version. Use a clean Kilo Desktop **1.0.4 x64** directory or [Kilo’s official x64 package](https://github.com/Kilo-Org/kilo-desktop/releases/download/v1.0.4/c6f20614-KiloDesktop-1.0.4-full.nupkg), even when upgrading from R2. Keep the `c6f20614-` prefix. The unprefixed package for this version targets ARM64.

Verify the installer, choose a new folder with a short path, then run `Kilo-Intl.exe`. Multilingual builds share a desktop profile. Existing language preferences take priority. Setup may update existing multilingual shortcuts. To roll back, close R3 and run the executable from the old folder.

### SHA-256

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath '.\Kilo-Desktop-Multilingual-1.0.4-r3-win-x64-Setup.exe'
```

```text
2316502b905926991f4f4e9110471cd733ca164e0bfef26807bb04bcbc89db0a
```

**验证与限制 · Verification and limits**

63 项自动测试通过，已验证两种安装来源、失败回滚、10 种语言的欢迎页和语言切换重启。社区安装器和应用未签名。未用真实账号测试登录、付费模型或工作区恢复。

All 63 tests passed. Both installation methods, rollback, all ten welcome screens and a language restart were checked. The community installer and app are unsigned. Account sign-in, paid models and workspace recovery were not tested with a live account.

[中文指南](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/blob/v1.0.4-intl.3/docs/Chinese.md) · [English guide](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/blob/v1.0.4-intl.3/docs/English.md) · [验证记录 · Verification](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/blob/v1.0.4-intl.3/docs/Verification.md) · [Notices](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/blob/v1.0.4-intl.3/NOTICE.md)

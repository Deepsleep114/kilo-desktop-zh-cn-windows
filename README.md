# Kilo Desktop 简体中文补丁 · Windows x64

[**下载中文安装器**](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.3-zh.1/Kilo-Desktop-zh-CN-1.0.3-zh.1-win-x64-Setup.exe)　·　[版本说明和校验文件](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/tag/v1.0.3-zh.1)　·　[获取对应的官方原版](https://github.com/Kilo-Org/kilo-desktop/releases/tag/v1.0.3)　·　[English](docs/English.md)

为 **Kilo Desktop 1.0.3 的 Windows x64 版**提供简体中文界面。补丁读取本机的官方安装文件，在新目录生成可独立运行的中文版。英文版继续保留，两个版本可以分别启动。

> **安装前请确认版本。** 需要已安装的官方 1.0.3 x64。其他版本、ARM64、Kilo CLI 和 VS Code 扩展均不适用。此社区版本未经官方签名。若校验不符，请停止使用该文件。

## 三步安装

1. 安装 [Kilo Desktop 1.0.3 官方 Windows x64 版](https://github.com/Kilo-Org/kilo-desktop/releases/download/v1.0.3/Kilo-1.0.3-x64-Setup.exe)。如果已经安装这个版本，直接进入下一步。新版用户建议保留现有环境，不要为试用补丁覆盖现有安装。
2. 下载本项目 Release 中的 **`…win-x64-Setup.exe`** 并核对下方 SHA-256。双击后检查原版目录，中文版目标须是尚不存在的文件夹，点击「安装中文版」。普通用户目录无需管理员权限。
3. 安装完成后点击「启动中文版」。下次运行新目录中的 **`Kilo-ZH.exe`**。如果刚才已打开另一个中文副本，请先正常退出旧副本。

<details>
<summary>查看安装器界面（示例路径）</summary>

![安装器显示两个独立目录、官方原版下载入口和安装按钮](docs/setup.png)

</details>

| 路径 | 默认位置 |
| --- | --- |
| 原版安装目录 | `%LOCALAPPDATA%\KiloDesktop\app-1.0.3` |
| 中文版安装目录 | `%LOCALAPPDATA%\Programs\Kilo-ZH-1.0.3-zh.1` |
| 中文版桌面配置 | `%APPDATA%\Kilo Desktop ZH` |

## 覆盖范围

- 汉化首次设置、工作区、会话、模型服务商、MCP、权限提示、Git、终端、笔记本与常用设置。该版本记录了 4,330 处文本替换，涉及 2,813 种英文原文。模型名称、协议名、技术标识和部分动态信息仍可能显示英文。
- 在 Windows 初始向导为系统窗口控件预留位置，避免「退出设置向导」与窗口关闭按钮重叠。
- 保留 Electron 的应用资源完整性校验。原版安装目录保持不变。中文版独立使用桌面配置，系统环境变量、CLI 配置与部分后台服务仍可能共享。
- 中文版不自动升级，也不接管原版的协议关联。浏览器登录回调可能打开原版。汉化不会提供 API 密钥、模型额度或订阅，也不会更改服务商的计费规则。

## 验证下载

在下载目录中打开 PowerShell，运行以下命令，比对文件哈希与下方校验值或 Release 中的 [SHA256SUMS.txt](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.3-zh.1/SHA256SUMS.txt)。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath '.\Kilo-Desktop-zh-CN-1.0.3-zh.1-win-x64-Setup.exe'
```

```text
e5be60d6d2ab2a77c80ab6d337009e7d7da28b7fc7162f099fbae542303c14fe
```

安装器约 **152 MiB**，包含 Electron 运行时、增量数据和校验清单。原版 Kilo 程序文件在你的电脑上读取。安装过程无需上传文件或填写 API 密钥。哈希可用于检测文件差异，不能替代发布者签名。

## 常见问题

**为什么安装器提示版本不匹配？**

请确认所选目录下有 `resources\app.asar`，并在原版设置中确认实际版本。官方客户端可能已经自行更新。补丁遇到不匹配的文件会停止，不要跳过校验。

**如何接入已有模型？**

在「设置 → AI 服务商 → 添加 AI 服务商」选择对应服务商，或进入「自定义服务商」按网关文档选择接口。模型服务商、第三方网关、浏览器登录和 MCP 实际调用未经完整回归。

**如何恢复英文或移除中文版？**

退出中文版，打开原版 Kilo 即可。移除前请确认没有把项目文件放在中文版安装目录内。移除该独立目录会保留工作区配置和历史记录，无需清理原版或全局配置。

## 开发与许可

[本地构建、测试和发布说明](docs/Build.md) · [许可与来源](NOTICE.md) · [报告翻译问题](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/issues)

感谢 [Kilo Desktop](https://github.com/Kilo-Org/kilo-desktop) 及 [aiwenyidemaoqingnian 的 macOS 汉化词典](https://github.com/aiwenyidemaoqingnian/kilo-desktop-zh-cn)。这是非官方 Windows 适配。使用上游软件须遵守其许可与条款。反馈问题时请隐去密钥、工作区路径、账户信息和私有代码。

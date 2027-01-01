# Kilo Desktop Multilingual R2 · Windows x64

**Community patch 1.0.4-intl.2 for Kilo Desktop 1.0.4**

**[Download installer · 下载安装器](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.2/Kilo-Desktop-Multilingual-1.0.4-r2-win-x64-Setup.exe)** · [SHA-256](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.2/SHA256SUMS.txt) · [Source ZIP](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.2/Kilo-Desktop-Multilingual-1.0.4-r2-source.zip)

Choose your language on the welcome screen or under Settings → Appearance. The same installation supports English, Simplified Chinese, Traditional Chinese, French, Russian, Japanese, Korean, German, Spanish and Brazilian Portuguese. System default follows Windows.

### Install

1. Download `Kilo-Desktop-Multilingual-1.0.4-r2-win-x64-Setup.exe` and `SHA256SUMS.txt` together. Check the installer with PowerShell before use.
2. Select a clean Kilo Desktop 1.0.4 x64 installation folder or [download Kilo’s official x64 package](https://github.com/Kilo-Org/kilo-desktop/releases/download/v1.0.4/c6f20614-KiloDesktop-1.0.4-full.nupkg). Keep the `c6f20614-` filename prefix. The unprefixed package for this release is ARM64.
3. Install into a new directory. Run `Kilo-Intl.exe`. Save work before confirming a language restart. To return to R1, close R2 and run your existing R1 executable. Both multilingual versions share a desktop profile.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath '.\Kilo-Desktop-Multilingual-1.0.4-r2-win-x64-Setup.exe'
```

SHA-256 for the reviewed installer

```text
82de553aaf3f56461e5500e563ca709454c984b50ea5138aa21da0a23c4f6a5f
```

### Changes

- Fixed four mixed-script words in Russian. Clarified prompts for lost edits, file deletion, conversation rollback and Git commits in French and Russian.
- Connected the six reading settings labels and three Git progress messages to the translation system.
- Source builds now use Windows bsdtar. Versioned build records and separate output folders protect against mixing R1 and R2 packaging inputs.

### Verification and limits

42 automated tests passed. Both installation methods produced the same application archive. All ten languages reached the welcome screen in isolated Windows sessions. The restart test switched from French to Russian, then English and back to the Windows default. The Appearance component was tested separately with simulated preferences.

This is an unsigned, unofficial language patch. It does not take over the original app’s updates or URL associations. Some diagnostics can remain in English. Translation review is ongoing. Browser sign-in, paid models and full workspace recovery were not tested with a real account. Check the [upstream license](https://github.com/Kilo-Org/kilo-desktop/blob/v1.0.4/LICENSE.md) and [terms](https://kilo.ai/terms).

---

### 简体中文

仅适用于 Windows x64 版 Kilo Desktop 1.0.4。下载并核对 R2 安装器和同目录的校验文件，选择已有的官方原版目录，或直接读取上方链接的官方 x64 原包。使用独立新目录安装。打开欢迎页左上角或「设置 → 外观 → 界面语言」切换语言。切换时请先保存工作，再确认重启。

R2 修正了法语和俄语的关键提示，补齐阅读设置和 Git 进度文案。多语言版本共用配置，可以保留 R1 程序。社区安装器及应用未签名，不自动升级。

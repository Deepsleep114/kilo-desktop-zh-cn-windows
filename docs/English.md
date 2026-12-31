# Simplified Chinese for Kilo Desktop on Windows

[Download the patch installer](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.3-zh.2/Kilo-Desktop-zh-CN-1.0.3-zh.2-win-x64-Setup.exe) · [Checksums](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/tag/v1.0.3-zh.2) · [简体中文](../README.md)

This unofficial community patch targets **Kilo Desktop 1.0.3 for Windows x64**. It creates a separate Simplified Chinese build from an existing local installation. The Kilo CLI, VS Code extension, ARM64 and other desktop releases are outside its scope.

1. Check that you have the [official desktop release for Windows x64](https://github.com/Kilo-Org/kilo-desktop/releases/tag/v1.0.3). Keep any newer installation intact.
2. Download the installer and compare its SHA-256 with the release checksum. Both the installer and the community build are unsigned.
3. Confirm the source folder and select a new destination. Click **安装中文版** to install and **启动中文版** to open the app. Next time, open **Kilo 中文版** on the desktop or **Kilo Desktop 中文版** in the Start menu.

The first checkbox creates the Chinese desktop shortcut by default. The second is off by default. Select it to remove the current user's original **Kilo** desktop shortcut only if it points to the selected official installation and has no extra arguments. The English app and its Start menu entry stay in place.

The GUI installer creates a Start menu entry even when desktop creation is off. It updates its own shortcuts when you install into a new folder. If a shortcut cannot be created, run `Kilo-ZH.exe` in that folder. Command-line installs leave shortcuts alone.

The installer includes a separately packaged Electron runtime, patch data and file manifests. It verifies the official archive, reconstructs a localized archive, verifies the result and copies the required resources. The original app stays in place. Updates and URL associations remain with the original client. Some authentication redirects may therefore open the original client. The desktop profile is separate, but CLI configuration and background services may be shared.

To switch back, close the localized build and run the original. To remove the community build, first make sure the new application folder contains no personal projects, then remove that folder and its shortcuts. Profile data remains separate.

See [notices and upstream terms](../NOTICE.md) and [build instructions](Build.md). No endorsement by Kilo or Anaconda is implied.

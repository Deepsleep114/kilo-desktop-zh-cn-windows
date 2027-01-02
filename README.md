# Kilo Desktop Multilingual

**Windows x64 · Kilo Desktop 1.0.4 · Community patch 1.0.4-intl.3 (R3)**

**[Download R3 for Windows x64](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.3/Kilo-Desktop-Multilingual-1.0.4-r3-win-x64-Setup.exe)** · [SHA-256](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.3/SHA256SUMS.txt) · [Source ZIP](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.3/Kilo-Desktop-Multilingual-1.0.4-r3-source.zip) · [Release notes](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/tag/v1.0.4-intl.3)

[简体中文](docs/Chinese.md) · [English guide](docs/English.md) · [All 10 languages](docs/Languages.md) · [Build](docs/Build.md) · [Verification](docs/Verification.md) · [Contribute translations](docs/Translations.md) · [Notices](NOTICE.md)

Use Kilo Desktop in your preferred language. Choose a language on the welcome screen, then change it in **Settings → Appearance → Language**. One multilingual installation keeps the same desktop profile across language changes.

This unofficial community patch is independent of Anaconda and the Kilo team. It installs into a separate folder and keeps the original application in place.

![The welcome page in French with the language selector in the top-left corner](docs/welcome-fr.png)

## Languages

| Language | Locale | Language | Locale |
| --- | --- | --- | --- |
| [English](docs/Languages.md#en) | en-US | [简体中文](docs/Languages.md#cn) | zh-CN |
| [繁體中文](docs/Languages.md#tw) | zh-TW | [Français](docs/Languages.md#fr) | fr-FR |
| [Русский](docs/Languages.md#ru) | ru-RU | [日本語](docs/Languages.md#ja) | ja-JP |
| [한국어](docs/Languages.md#ko) | ko-KR | [Deutsch](docs/Languages.md#de) | de-DE |
| [Español](docs/Languages.md#es) | es-ES | [Português (Brasil)](docs/Languages.md#br) | pt-BR |

**System default** follows Windows on each launch and falls back to English if the system language is unavailable. The interface is translated locally. Your code, terminal output and AI responses retain their original language.

## Install R3

[Download the R3 installer](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.3/Kilo-Desktop-Multilingual-1.0.4-r3-win-x64-Setup.exe) for Kilo Desktop 1.0.4 x64. The [older Chinese-only release](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/tag/v1.0.3-zh.2) targets 1.0.3. You can also [build R3 from source](docs/Build.md).

1. Even if you have R2, start with a clean **Kilo Desktop 1.0.4 Windows x64** folder, or [download the matching x64 package from Kilo](https://github.com/Kilo-Org/kilo-desktop/releases/download/v1.0.4/c6f20614-KiloDesktop-1.0.4-full.nupkg). Keep the package filename, including the `c6f20614-` prefix. The unprefixed package for this particular release contains ARM64 binaries.
2. Verify `Kilo-Desktop-Multilingual-1.0.4-r3-win-x64-Setup.exe` against its accompanying `SHA256SUMS.txt`. Both the installer and multilingual app are unsigned. A checksum verifies file consistency. It cannot authenticate the publisher.
3. Put the official package next to the installer for automatic detection, or select **File…** or **Folder…** in the installer. Choose a language and a short, unused destination path. Existing installations remain untouched.
4. Open **Kilo Multilingual** or run `Kilo-Intl.exe`. Save your work before restarting to change the language. Cancelling the restart keeps your preference for the next launch.

![English installer with example paths and the original shortcut preserved by default](docs/setup-en.png)

**Installing over an existing folder is intentionally blocked.** Setup may update existing multilingual shortcuts. Keep your old installation if you want to roll back. Close R3 before launching the previous version’s `Kilo-Intl.exe`. R1, [R2](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/tag/v1.0.4-intl.2) and R3 share the multilingual profile. The original English and older Chinese-only editions have separate desktop profiles. CLI settings, credentials and services may still be shared.

## What's changed in R3

- Language selectors in open Kilo windows now show the same saved choice. Restart Kilo to apply it to the rest of the interface.
- Revised 50 translations across German, Russian, Korean, French and Spanish. Five more Conda permission warnings now use your interface language, including warnings about deleting an environment and updating all packages.
- The build tools now clean up temporary files after download, build or packaging errors. A failed build preserves the previous successful build.

See the [R3 release notes](docs/Release-R3.md) and [verification record](docs/Verification.md).

## Before use

This build does not register itself for the official protocol or use official automatic updates. Browser sign-in may return to the original app. Translations include machine-assisted drafts. Some third-party content and diagnostic text may remain in English. Check consequential actions against English if a prompt is unclear.

For a reset, exit the app and write `auto` or `en-US` as the only line in `%APPDATA%\Kilo Desktop Intl\interface-language.txt`. To remove the app, close it, check the install folder for personal work, then remove only that folder and its shortcuts. Your profile is kept.

[Upstream license](licenses/Kilo-Desktop-1.0.4.md) · [Terms](https://kilo.ai/terms) · [Third-party notices](NOTICE.md)

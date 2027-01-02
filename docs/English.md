# Kilo Desktop Multilingual for Windows x64

This unofficial Windows patch targets Kilo Desktop **1.0.4**. One installation supports English, Simplified and Traditional Chinese, French, Russian, Japanese, Korean, German, Spanish and Brazilian Portuguese. It can also follow the system language.

[Download R3 (1.0.4-intl.3)](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.3/Kilo-Desktop-Multilingual-1.0.4-r3-win-x64-Setup.exe) and its [SHA-256 checksums](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/download/v1.0.4-intl.3/SHA256SUMS.txt). The Windows installer is `Kilo-Desktop-Multilingual-1.0.4-r3-win-x64-Setup.exe`. See the [release notes](Release-R3.md) and [test record](Verification.md). The 1.0.3-zh.2 GitHub release is the older Chinese-only patch.

[Language quick start](Languages.md) · [简体中文](Chinese.md)

R3 keeps language selectors in sync across open windows. Restart Kilo to apply the saved language to the rest of the interface. R3 also revises 50 translations in five languages and localizes five more Conda permission warnings.

## Install

1. Use a clean installation of Kilo Desktop 1.0.4 for x64 or [download the official x64 package](https://github.com/Kilo-Org/kilo-desktop/releases/download/v1.0.4/c6f20614-KiloDesktop-1.0.4-full.nupkg). The filename begins with `c6f20614-`. The unprefixed package for this particular release contains ARM64 binaries.
2. Check the local setup executable against its accompanying SHA256SUMS.txt. The community installer and executable are unsigned. A hash checks file consistency. It cannot authenticate the publisher.
3. Choose a language. Select the official app folder or package file. The setup wizard automatically detects the matching package beside the installer. Choose a short path to a new destination folder. The original application stays in place.
4. Run `Kilo-Intl.exe`. You may change the language on the welcome screen or under **Settings → Appearance → Language**. Save work before confirming a restart. Cancelling the restart leaves the preference saved for the next launch.

![Russian welcome screen](welcome-ru.png)

Language selection is separate from conversation language. The patch does not translate model replies or user content. Product names, external content, some diagnostics and untranslated strings may remain in English. Translations include machine-assisted drafts. Review important prompts against English when uncertain.

To return to [R2](https://github.com/Deepsleep114/kilo-desktop-zh-cn-windows/releases/tag/v1.0.4-intl.2), close R3 and run `Kilo-Intl.exe` from your R2 folder. Multilingual revisions share the desktop profile in `%APPDATA%\Kilo Desktop Intl`. The CLI, credentials and background services can still be shared with other Kilo installations. The application does not take over protocol associations or official updates. Browser sign-in may route to the original app. Existing profile choices take priority over the initial language in the installer.

To reset the UI, exit the application and write `en-US` or `auto` on a single line in `%APPDATA%\Kilo Desktop Intl\interface-language.txt`. To remove the multilingual build, close it and remove its standalone folder and shortcuts after confirming the folder contains no personal projects. The profile remains available.

[Build guide](Build.md) · [Add a translation](Translations.md) · [Licenses](../NOTICE.md)

# 在 Windows x64 构建多语言版

基线为 [Kilo Desktop v1.0.4](https://github.com/Kilo-Org/kilo-desktop/releases/tag/v1.0.4)。建议使用 Node.js 24.11 或更高的 24.x，本次实测 24.23.0。需要 npm、Windows PowerShell 5.1、.NET Framework 4.8、系统的 curl.exe 和 tar.exe。建议使用短路径（如 `D:\kilo`）并预留 10 GB 空间。安装器要求目标目录及临时目录下的完整文件路径均少于 249 个字符。若安装回归提示路径过长，请将测试副本移到较短的路径再运行。完整安装回归会再创建两个临时安装目录。

## 构建和验证

在项目根目录运行以下命令。

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run upstream
npm.cmd run upstream -- --prepare
npm.cmd run validate
npm.cmd test
npm.cmd run build
npm.cmd run package
npm.cmd run smoke:install
```

- `upstream` 检查 GitHub 最新标签和已知 x64 原包的名称、下载地址、摘要。发现新版时返回 2，人工评估新版。无参数检查不下载应用。
- `upstream -- --prepare` 只下载和解包固定的官方 1.0.4 x64 原包到 `.cache/x64/lib/net45`，不会运行安装器。已有干净官方目录时也可以直接设置 `$env:KILO_SOURCE`，其优先级高于缓存和默认原版安装目录。双路径安装回归需要准备原包。
- `test` 包含词典校验、模板求值、Electron 通信、重启确认、增量数据、快捷方式、安装器布局和版本检测。设置 `$env:KILO_SCREENSHOTS='.cache/screens'` 可导出各语言安装器截图，截图采用示例目录。
- `build` 首次使用官方 [Electron 45.8.1 Windows x64](https://github.com/electron/electron/releases/download/v45.8.1/electron-v45.8.1-win32-x64.zip) 时先下载并验证。也可将已核验的 `electron-v45.8.1-win32-x64.zip` 放在 `.cache`。版本与 [Kilo 1.0.4 锁文件](https://github.com/Kilo-Org/kilo-desktop/blob/v1.0.4/pnpm-lock.yaml) 一致。
- `package` 生成 `dist/r3/Kilo-Desktop-Multilingual-1.0.4-r3-win-x64-Setup.exe` 和 `dist/r3/SHA256SUMS.txt`。每次修改翻译、脚本、运行环境或许可后先重新运行 `build`。编译时间和环境可能使安装器哈希不同。
- `smoke:install` 校验真实的安装包，覆盖错误原包、错误语言、嵌套目标、资源缺失回滚、中文和空格路径、现存目录保护、从原包及目录安装。测试不启动应用，不创建系统快捷方式。测试后的独立临时目录会自动移除。

## 分开保存各版构建

R3 通过 `.cache/current-1.0.4-intl.3.txt` 定位最近一次成功的构建，打包输出位于 `dist/r3/`。R1 的 `.cache/current.txt` 和 R2 的 `.cache/current-1.0.4-intl.2.txt` 均不会用于 R3 打包。构建成功后才会更新本版指针。

`package` 和 `smoke:install` 核对版本、构建输入及安装数据摘要。若缺少指针或输入已变化，请从 `build` 重新运行。不要手工改指针。打包时使用独立的临时 ZIP，逐项核对后才会正式写入 `payload.zip`。

`upstream -- --prepare` 使用 Windows 系统目录中的 bsdtar，先核对原包和临时解压出的归档，再启用新目录。两个 shell 比对时务必使用两个未预置 `.cache/x64` 的独立副本，已有解包缓存会跳过解压。

## 已锁定的输入

| 文件 | SHA-256 |
| --- | --- |
| [官方 x64 nupkg](https://github.com/Kilo-Org/kilo-desktop/releases/download/v1.0.4/c6f20614-KiloDesktop-1.0.4-full.nupkg) | `2c9aaffdd9abf7a288be78ad45b84e83904b91568844e5bfcd6251f6521af069` |
| x64 原版 resources/app.asar | `da40d7f5ca126d2087a04211f9ff7df76b0c85e8ba9498ba4774c5b6981e6ad3` |
| 11,497 项资源路径与 SHA-256 清单 | `15564111cd7be69956e8fd7d168ffaf3da662ca12f6e96116b5c11683eaaf044` |
| [Electron 45.8.1 x64](https://github.com/electron/electron/releases/download/v45.8.1/SHASUMS256.txt) | `79952d052efe63056a11e868b1261585222a2bad42591d92ee90e7c0e10d1178` |

只有经核验的输入才能生成补丁。不要以跳过哈希、关闭完整性校验或直接替换文件的方式适配新版。

## 安装器命令行

```powershell
$setup = (Resolve-Path '.\dist\r3\Kilo-Desktop-Multilingual-1.0.4-r3-win-x64-Setup.exe').Path
$src = (Resolve-Path '.\.cache\c6f20614-KiloDesktop-1.0.4-full.nupkg').Path
$target = Join-Path $env:LOCALAPPDATA 'Programs\Kilo-Intl-1.0.4-r3'
& $setup --install $src $target fr-FR | Out-Host
$LASTEXITCODE
```

命令行接收原版目录或原包、绝对目标路径和可选的语言代码。默认 `auto`。命令行不创建或移除快捷方式，不打开应用。退出码 0 表示成功，1 表示安装失败，2 表示参数或语言代码错误。选择独立新目录。图形安装器还可以创建用户级快捷方式。

## 更新入口

| 文件 | 作用 |
| --- | --- |
| `tools/version.cjs`、`tools/source.cjs` | 固定版本、资源指纹、文件架构和来源 |
| `tools/upstream.cjs`、`tools/extract.cjs` | 比对上游、只读提取候选界面词条 |
| `tools/localize.cjs`、`tools/ui-targets.cjs`、`tools/integrate.cjs` | 筛选语法树中的界面文案，在已确认的主进程、预加载和渲染入口加入语言功能 |
| `runtime/`、`locales/` | 语言匹配、偏好持久化、复数、菜单、设置搜索、重启和翻译 |
| `tools/release.cjs` | 核对版本与文件指纹，生成各版本的独立打包路径 |
| `tools/delta.cjs` | 对齐 ASAR 文件、限制变更范围、重放增量并逐字节比较 |
| `installer/` | Windows 安装器、语言选择、校验、快捷方式和失败回滚 |

运行 `npm.cmd run extract -- "D:\path\to\new\app"`，从原版目录提取新候选词条到 `.cache/candidates-*.json`。该步骤不执行目标脚本，也不会修改兼容性版本。候选项包含技术标识、第三方名称和内部诊断信息，需要按实际界面筛选。升级时核对原版来源、CPU 架构、锁文件、归档、资源范围、代码挂接位置和测试。阅读[翻译指南](Translations.md)。

交付前应在临时用户目录启动多语言版，核对欢迎页、设置、语言切换、取消重启、确认重启和退出。正式账号登录、模型使用、协议回调等需要单独的端到端验证。不要在发布附件中包含官方整包、重建的 ASAR、开发缓存、私有配置或用户数据。

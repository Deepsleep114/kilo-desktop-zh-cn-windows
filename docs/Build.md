# 从已安装的原版构建中文安装器

## 准备

在 Windows x64 上使用 Node.js 24、npm、Windows PowerShell 5.1、.NET Framework 4.8 和系统的 curl.exe。建议预留 5 GB 磁盘空间。Git 仓库不包含原版程序或用户配置。

先取得 [官方 v1.0.3 的 Windows x64 安装器](https://github.com/Kilo-Org/kilo-desktop/releases/tag/v1.0.3)。官方安装器的 SHA-256 为 `4cd200491f2e2bc1b9e10b3808054375b924da61f5be086222bcaa67ee0aaf1c`。默认读取本地 `%LOCALAPPDATA%\KiloDesktop\app-1.0.3`。如安装在其他位置，可将环境变量 `KILO_SOURCE` 设为包含 `resources` 的原版目录。

在项目根目录运行以下命令。

```powershell
npm.cmd ci --ignore-scripts
npm.cmd test
npm.cmd run build
npm.cmd run package
```

构建阶段首次使用 [Electron 45.7.0 Windows x64](https://github.com/electron/electron/releases/tag/v45.7.0) 时会从官方 GitHub Release 下载并核验。也可先将已核验的 `electron-v45.7.0-win32-x64.zip` 放进 `.cache`。最终文件位于 `dist`，包括未签名的安装器和 `SHA256SUMS.txt`。不同构建时间或编译环境可能使最终 EXE 哈希不同。

## 文件与流程

| 文件 | 职责 |
| --- | --- |
| `locales/zh-CN.json`、`locales/main.zh-CN.json` | 界面和主进程词条，模板变量用 `${…}` 表示，保留顺序及数量 |
| `tools/localize.cjs` | 解析编译后脚本的语法树，按属性和调用位置筛选文案，调整窗口标识、更新与协议关联 |
| `tools/build.mjs` | 校验输入、保留运行时保护设置、生成中文资源包及独立运行时 |
| `tools/delta.cjs` | 对齐 ASAR 内部文件，生成 COPY 和 DATA 指令，逐字节验证重建结果 |
| `installer/Engine.cs` | 验证原版和安装器资源，在暂存目录生成中文副本，全部通过后改名为最终目录 |
| `installer/Window.cs` | 中文安装界面与快捷方式选项 |
| `installer/Shortcuts.cs` | 在当前用户的桌面和开始菜单创建快捷方式，检查已有链接归属 |
| `tests/ShortcutTests.cs` | 在隔离的临时目录中测试真实 Windows 快捷方式 |
| `tools/package.ps1` | 压缩运行时和差异，生成校验值，调用系统 C# 编译器 |

原版 `app.asar` 的 SHA-256 为 `138aefab7be3ff66b72afa785ccc3770aa97c9e3ae78d49c7e20e809a8cb7794`。安装器重建的 `app.asar` 应与对应构建目录下 `stats.json` 的 `output` 一致。

安装器支持带两个绝对路径的命令行参数 `--install "原版目录" "目标新目录"`，不会创建或移除快捷方式，也不会自动启动客户端。退出码 0 表示完成，1 表示安装失败，2 表示参数错误。

## 维护新版本

当前版本的词条位置、资源清单和文件校验均针对 1.0.3。升级时要检查上游变更和上下文，核实原版文件来源，从新版本重新生成清单。不要把旧补丁直接用于新版。发布前请核对增量文件、运行时许可和实际上传清单，确认不携带原版归档、构建缓存、桌面配置和密钥。

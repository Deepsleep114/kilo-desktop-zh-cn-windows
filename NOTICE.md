# 许可与来源

本项目是面向 Windows x64 的非官方简体中文增量补丁，与 Anaconda、Kilo 团队没有隶属或背书关系。Kilo、Kilo Desktop 名称仅用于说明兼容性。

## Kilo Desktop

用户须自行取得 [Kilo Desktop 1.0.3](https://github.com/Kilo-Org/kilo-desktop/releases/tag/v1.0.3) 并遵守适用的[服务条款](https://kilo.ai/terms)与[上游许可](licenses/Kilo-Desktop-1.0.3.md)。上游 OCVSAL 1.0 允许修改、测试和发布修改，权利人保留对修改的权利。上游许可要求在生产环境使用其软件须有权利人提供的有效商业协议。

安装器不含上游完整程序、完整 app.asar、原版安装器、账户或会话。它在本机核对原版文件，复制原版所需资源，应用简体中文差异并生成单独的本地版本。中文构建使用独立桌面配置名称和应用标识，保留原版的协议关联，不使用官方自动更新。它不会改变上游软件的使用许可。第三方组件沿用各自的许可，详见安装后的 resources/THIRD_PARTY_NOTICES.txt 等文件。

## 译文和运行时

- 部分译文来自 [aiwenyidemaoqingnian/kilo-desktop-zh-cn](https://github.com/aiwenyidemaoqingnian/kilo-desktop-zh-cn/tree/b575e9f94281220265e630d680209ae67a5fe91c)，保留其 [MIT 许可与版权声明](licenses/Translations-MIT.txt)。本项目另行适配 Windows 版本，不使用其 macOS 安装程序。
- 安装器携带由 [Electron 45.7.0](https://github.com/electron/electron/releases/tag/v45.7.0) 构建的 Windows 运行时。详见 [Electron 许可](licenses/Electron-MIT.txt) 和安装目录的 LICENSES.chromium.html。
- 用于构建的工具及依赖各自适用其许可证。未对项目整体授予 MIT 许可。上游权利和已有第三方许可不受此说明影响。

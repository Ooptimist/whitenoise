# 像素白噪音

像素场景、环境白噪音与宠物互动演示。

## 构建与运行

安装 Python 3，然后在项目目录运行：

```sh
python build.py
```

双击打开生成的 `dist/whitenoise-demo.html` 即可体验。

## 目录

- `src/`：页面、样式、场景代码及运行所需的音频和缩略图。
- [音效提示词档案](src/audio/PROMPTS.md)：素材文件对应的中英文提示词、生成设置和历史版本。
- `build.py`：将源码和素材内联为单个 HTML 文件，无第三方 Python 依赖。
- `tools/`：开发截图与互动预览工具；部分工具需要 Pillow、Playwright 或本机 Chrome。

本地助手记忆、私密配置、缓存及生成的预览文件不纳入版本控制。

## Windows 体验版（Tauri）

构建环境：Windows、Python 3、Node.js、Rust MSVC 工具链与 Visual Studio C++ Build Tools。

```sh
npm ci
npm run desktop:build
```

安装包生成在 `src-tauri/target/release/bundle/nsis/`，可直接启动的程序为
`src-tauri/target/release/pixel-whitenoise.exe`（须保留旁边的 `audio/` 目录）。运行需要 WebView2；安装包会在缺少运行时的电脑上联网安装它。

此版复用网页的本地素材，安装后场景和音效可离线使用。点击“点击进入”后开始体验；最小化保留进程，关闭窗口退出。
设置保存在应用自己的 WebView2 数据目录，不会自动继承浏览器里的设置。
暂未加入托盘、自动更新或代码签名；安装包用于本地体验。构建产物不纳入 Git。

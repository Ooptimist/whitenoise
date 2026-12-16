# 像素白噪音

像素场景、环境白噪音与宠物互动演示。

## 构建与运行

安装 Python 3，然后在项目目录运行：

```sh
python build.py
```

双击打开生成的 `dist/whitenoise-demo.html` 即可体验。

## 乡间小院的 3D 风格

进入乡间小院，打开「3D像素」→「3D参数」→「场景风格」。可选方块贴图、像素点云、游戏美术和照片写实。后两种只在乡间小院显示。照片写实使用独立镜头，默认和游戏美术一样显示已开启的宠物，沿用自由走动设置，点击地面即可唤宠。可在「实景显示」中临时隐藏像素宠物。隐藏只影响画面与点击唤宠，宠物和声音设置保持原样。原版的节日建筑装饰保留在两种像素风格中。

桌面版首次选择时读取相应的本地模型。单文件版内嵌相同的压缩数据。日常构建无需 Blender。模型和材质来源见[小院素材说明](src/models/README.md)。

如需重新生成，用 Blender 5.3.1 在项目根目录执行

```sh
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_farm.py
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_farm.py -- --photo
python tools/build_desktop.py
python tools/test_blender_farm.py
```

两个命令分别重建游戏美术和照片写实网格，同时写入 `tools/out/farm/乡间小院.blend` 和 `tools/out/photo/林间小院.blend`。手工编辑前请另存副本。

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

0.1.1 性能调整：桌面版脚本、样式和缩略图拆分加载，缩略图延迟解码；音频仍按需读取。
前台 2D / 3D 最多 60 FPS，3D 模式不重复绘制 2D 画面；最小化后停止绘图，保留低频场景及音频事件更新。
录音解码缓存采用 64 MiB LRU 上限（不含正在播放的音频、当前场景引用和运行时自身内存），切换场景释放旧声源。
窗口恢复、音频上下文意外暂停时尝试恢复播放。系统睡眠期间不能继续发声。

开发回归检查（需 Python Playwright，等待打包完全结束后运行）：
`python tools/check_desktop.py --seconds 180`。使用独立的测试数据目录，检查全部场景、音频缓存、2D/3D 切换、真实最小化和播放恢复。

0.1.2 图标使用 `src/10_sprites.js` 中豆豆的原始像素形象，绿色圆角底板，四角透明。
使用 `python tools/build_icon.py` 可重新导出 SVG、PNG 和包含 16～256px 多尺寸的 ICO（需 Pillow 与 Playwright）。

0.1.3 安装时为现有桌面、开始菜单和本应用的任务栏固定快捷方式指定独立的豆豆图标，并通知 Windows 刷新图标缓存。

0.2.1 支持应用内更新：点击设置齿轮中的“检查更新”，查看更新说明、下载进度，确认后安装并重启。
启动后也会进行低频后台检查。更新前保存当前场景和混音设置，下载或验证失败时保留现有应用。
更新包使用独立签名校验，私钥保存在仓库外。构建、发布及密钥备份说明见 [应用更新文档](docs/UPDATES.md)。

0.2.2 更新检查增加圆环旋转反馈；最新版原位显示，仅有新版本时弹窗。设置按钮和更新入口的红点分别管理，并跨重启保存提醒状态。

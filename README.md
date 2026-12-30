# 像素白噪音

像素场景、环境白噪音与宠物互动演示。

## 构建与运行

安装 Python 3，然后在项目目录运行：

```sh
python build.py
```

双击打开生成的 `dist/whitenoise-demo.html` 即可体验。

## 28 张地图的 3D 风格

打开任意地图的「3D像素」→「3D参数」→「场景风格」，可选方块贴图、像素点云、游戏美术和照片写实。本次运行中，所有地图共用最近选定的场景风格，切换地图或返回 2D 后再进入 3D 都会沿用。首次进入新地图时按需加载对应模型。游戏美术和照片写实默认显示已开启的宠物，沿用自由走动设置，点击地面即可唤宠。可在「实景显示」中临时隐藏像素宠物。隐藏只影响画面与点击唤宠，宠物和声音设置保持原样。

「界面设置」→「画面帧率与节能」默认使用 60 帧。高刷新率屏幕可选「3D高刷」，3D 画面跟随屏幕刷新，最高 240 帧，2D 保持 60 帧。高刷会增加功耗。

默认在静置 10 秒、窗口失焦或用作壁纸时节能。可选择 12 帧（默认）、24 帧或静帧。前两档分别把 3D 渲染像素数限制在 1280×720 和 1600×900 以内，保持画幅比例。静帧会保留一幅画面，声音继续播放。回到窗口操作时恢复原帧率和清晰度。若要始终停留在静态画面，可选择「仅听声音」。窗口最小化、隐藏或系统确认壁纸被遮挡时，暂停绘制。

小镇街角保留咖啡馆、面包店、候车亭、街钟、电车和沿街桌椅。街钟按场景时间转动，电车与宠物在固定壁纸下也会继续活动。

森林营地可从两顶帐篷之间看到林间小径，前景有溪水、火塘、原木凳和茶具。篝火与火星受原有篝火开关控制，固定镜头节能时溪水、火焰和宠物仍会更新。开启「实景显示」里的宠物选项也会显示栖枝上的猫头鹰。

海边灯塔沿用原场景的声音开关。「灯塔雾笛」控制灯室和旋转光束，「海浪」控制浪线和浮标起伏，「渔船马达」控制船的行进，「沙滩篝火」控制火焰与火星。沙滩球跟随原场景运动，海鸥与像素宠物一起显示。

雪山木屋为可旋转的室内剖面。转动视角时，靠近镜头的墙面会让开。窗外保留积雪、松林和企鹅。「窗外风雪」切换降雪，室内的壁炉、水壶、摇椅、钟摆和收音机刻度灯跟随声源开关。钟面显示场景时间，炉边猫会在地面和座椅之间活动。

樱花庭院的垂樱使用实拍花簇材质，沿用 2D 版的长凳座位、枝头小鸟、变色龙、青蛙和锦鲤路线。鹿威子的倾倒与敲击声同步，檐下风铃、雨链、茶壶、溪流和落樱跟随对应的声源开关。

乡间小院至樱花庭院的 6 张地图使用独立模型，照片写实版用 Blender Cycles 预先计算建筑和地表的环境光及窗灯照明。

自习室至盛夏风筝台的 22 张地图沿用原有布局，分别在 Blender 中增建道具、植物或远景，并烘焙环境遮蔽。每张地图在 `tools/scenery/<场景 ID>.py` 中定义新增模型，在 `src/58_art_direction.js` 中定义局部光照和配色。两种风格共享网格和每张地图的独立镜头，照片写实会再使用扫描材质、法线、粗糙度和景深。列车外景、洗衣机滚筒、极光和时钟等动画沿用原有场景的控制。画面保留微缩模型比例和像素宠物。

12 帧和 24 帧节能时，固定镜头会复用背景和深度，暂停草木摆动，宠物、雨雪、风铃和火焰继续更新。自动旋转时仍实时绘制全景。

桌面版首次选择时读取相应的本地模型。单文件版内嵌相同的压缩数据。日常构建无需 Blender。模型和材质来源见[模型和材质说明](src/models/README.md)。

重建自习室至盛夏风筝台的 22 张场景时，在项目根目录使用 Node.js 与 Blender 5.3.1 执行以下命令。工程保存在 `tools/out/dioramas/`。若只重建其中几张，可在第二条命令末尾追加例如 `-- study pond`。

```sh
node tools/export_dioramas.cjs
blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py
python tools/build_desktop.py
python tools/test_blender_dioramas.py
python build.py
python tools/test_blender_dioramas.py --offline --gallery tools/out/dioramas/gallery
```

重建前 6 张地图时，用 Blender 5.3.1 在项目根目录执行

```sh
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_farm.py
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_farm.py -- --photo
blender -b "tools/out/photo/林间小院.blend" -t 6 --python-exit-code 1 -P tools/bake_farm_light.py -- 48
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_town.py
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_town.py -- --photo
blender -b "tools/out/town/小镇街角-写实.blend" -t 6 --python-exit-code 1 -P tools/bake_farm_light.py -- 48 --town
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_camp.py
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_camp.py -- --photo
blender -b "tools/out/camp/森林营地-写实.blend" -t 6 --python-exit-code 1 -P tools/bake_farm_light.py -- 48 --camp
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_sea.py
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_sea.py -- --photo
blender -b "tools/out/sea/海边灯塔-写实.blend" -t 6 --python-exit-code 1 -P tools/bake_farm_light.py -- 48 --sea
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_cabin.py
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_cabin.py -- --photo
blender -b "tools/out/cabin/雪山木屋-写实.blend" -t 6 --python-exit-code 1 -P tools/bake_farm_light.py -- 48 --cabin
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_garden.py
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_garden.py -- --photo
blender -b "tools/out/garden/樱花庭院-写实.blend" -t 6 --python-exit-code 1 -P tools/bake_farm_light.py -- 48 --garden
python tools/build_desktop.py
python tools/test_blender_farm.py
```

前两个命令分别重建游戏美术和照片写实网格，同时写入 `tools/out/farm/乡间小院.blend` 和 `tools/out/photo/林间小院.blend`。手工编辑前请另存副本。第三个命令烘焙小院光照。随后三条命令以相同方式生成小镇两套工程和独立光照贴图，工程保存在 `tools/out/town/`。森林营地、海边灯塔、雪山木屋和樱花庭院的工程分别保存在 `tools/out/camp/`、`tools/out/sea/`、`tools/out/cabin/` 和 `tools/out/garden/`。可只运行要更新的那一组命令。

## 目录

- `src/`：页面、样式、场景代码及运行所需的音频和缩略图。
- [音效提示词档案](src/audio/PROMPTS.md)：素材文件对应的中英文提示词、生成设置和历史版本。
- `build.py`：将源码和素材内联为单个 HTML 文件，无第三方 Python 依赖。
- `tools/`：开发截图与互动预览工具；部分工具需要 Pillow、Playwright 或本机 Chrome。

本地助手记忆、私密配置、缓存及生成的预览文件不纳入版本控制。

## Windows 体验版（Tauri）

构建需要 Windows、Python 3（带 Pillow 和 WebP 支持）、Node.js、Rust MSVC 工具链与 Visual Studio C++ Build Tools。

```sh
python -m pip install Pillow
npm ci
npx tauri build --config src-tauri/tauri.trial.conf.json
```

上面的本地体验版启用 LZMA 压缩。正式版仍通过 `npm run desktop:build` 构建，保留增量更新所需的打包方式。两种版本都会逐字节校验压缩模型，并将五张 RGB 贴图按原尺寸转成高质量 WebP。原始素材和独立 HTML 保持原格式。

安装包生成在 `src-tauri/target/release/bundle/nsis/`，可直接启动的程序为
`src-tauri/target/release/pixel-whitenoise.exe`（须保留旁边的 `audio/` 目录）。运行需要 WebView2；安装包会在缺少运行时的电脑上联网安装它。

此版复用网页的本地素材，安装后场景和音效可离线使用。最小化时保留进程，关闭窗口时按设置退出或收起至托盘。设置保存在应用自己的 WebView2 数据目录，不会自动继承浏览器里的设置。体验版使用独立标识，构建时不生成更新签名文件。构建产物不纳入 Git。

桌面端仅在启用声源时创建相应音频节点，已解码录音的共享缓存上限为 32 MiB，播放中的录音与系统运行时会额外占用内存。最小化、壁纸完全遮挡或仅听声音时停止连续绘图，继续更新声音事件。持续 8 秒后回收 3D 模型和离屏缓冲，恢复时按需加载，首次重绘可能稍有延迟。
窗口恢复、音频上下文意外暂停时尝试恢复播放。系统睡眠期间不能继续发声。

### Windows 原生后台混音

Windows 体验版在「仅听声音」稳定约 1.2 秒后准备交接。正常画面最小化或动态壁纸完全被遮挡时约等 4.5 秒。内置循环 MP3 使用 Symphonia 从安装目录读取压缩文件，按需解码浮点采样。采样率不同的录音由 Rubato 连续重采样。每次安排约 250 毫秒的立体声或单声道音频，通常预排 0.55～0.8 秒，不在音频设备回调内读取文件。混响脉冲、定点音效和其他兼容录音由共享内存传递，单条上限 16 MiB，合计 96 MiB。更大的录音和多声道内容继续在网页端播放。

#### 省内存挂机

1. 选择「仅听声音」，在「手动音量」下搭配内置录音。可用乡间小院的默认声音，或只开雨声。
2. 最小化窗口，或在开启「关闭时最小化到托盘」时关闭窗口。程序会等待混音稳定、网页短音效和混响播完，再释放 WebView2。若全程没有网页音效，这个过程通常需要数秒。
3. Windows 原生窗口和托盘留在应用进程中，Rust 后台线程继续解码、混音、安排兼容的间歇音效和环境声像。无需安装系统服务，退出软件即停止。可通过任务栏、托盘或再次启动程序恢复。界面重建时原生混音继续播放，随后按播放位置淡入网页音频。

需要宠物位置、动态天气、合成声源或复杂交互的组合，部分自定义录音，正在使用的对话框、更新任务和壁纸模式会保留网页。网页打开时由共享内存同步空间参数和设备时钟。解码、共享内存或设备异常会尝试恢复网页播放。两种解码器、混音时钟和设备延迟可能在交接时产生细微差异。

#### 复测

使用 Python Playwright 和 psutil，先关闭正在运行的桌面程序。测试配置静音最终输出，在静音前取信号。可指定另一版 exe 路径，同级需有该版本的 `audio` 文件夹。

- `python tools/test_native_audio.py --all-scenes` 检查原生信号、时钟、声源开关、中断回退、静音、恢复和逐场景切换。
- `python tools/test_background_service.py` 实际最小化、关闭到托盘，检查 WebView2 子进程退出、后台时钟及前台恢复。默认每组采样 36 秒。对保留 WebView2 的上一版原生混音程序使用 `--baseline`。
- `python tools/benchmark_windows.py --audio-mixes` 测量仍显示界面时的纯音频模式。每组稳定 19 秒后采样 11.5 秒，添加 `--long-sample` 则稳定 36 秒后采样 15 秒。

`cpuMs` 是进程树每秒使用的 CPU 毫秒数，1000 代表占满一个逻辑核心。`privateMiB` 是专用提交量，`ussMiB` 是独占常驻内存。两者分别统计，不能相加。

开发回归检查（需 Python Playwright，等待打包完全结束后运行）：
`python tools/check_desktop.py --seconds 180`。使用独立的测试数据目录，检查全部场景、音频缓存、2D/3D 切换、真实最小化和播放恢复。

性能对照使用 `python tools/benchmark_windows.py [程序路径]`，另需安装 psutil。添加 `--audio-only` 可单测启动即仅听声音。测试固定页面尺寸，模拟壁纸可见与完全遮挡，不修改系统桌面。以 MiB 分别报告进程树私有提交量（privateMiB）、独占驻留内存（ussMiB）和显存分配，三者不能直接相加。cpuMs 是每秒消耗的 CPU 毫秒数，1000 代表占满一个逻辑核心。

### Windows 3D 渲染与桌面壁纸

桌面版对 22 张 DIO 地图使用 Rust 后台线程流式解码。顶点与索引通过一次性只读 WebView2 共享缓冲区上传。1024 分度的位置坐标、顶点色、法线、UV 和遮蔽值保留原始精度。其余 6 张 YRD 地图和独立 HTML 沿用原有资产读取路径。

识别到支持的 Direct3D 11 适配器时，首次太阳阴影由原生 D3D11 深度通道渲染。使用同一设备型号，避免在混合显卡系统上主动唤醒其他显卡。1536×1536 的深度图只在装载时读回一次，上传后释放临时设备和共享缓冲。日照变化、设备不支持或纹理导入失败时走 WebGL2 阴影通道。前台交互窗口和独立 HTML 保留 WebGL2 绘制，以便使用网页面板、点选和拖动。

构建 Windows 版需要 Visual Studio C++ 构建工具及 Windows SDK。桌面测试通过 `Farm3D.rendererInfo()` 区分网格与当前阴影路径。修改投影或材质标签时应同步检查 `src-tauri/src/shadow_d3d11.cpp` 和 `src/58_dioramas.js`。

#### 独立 3D 壁纸

Windows x64 版在进入动态壁纸后创建独立的 ANGLE / Direct3D 11 窗口。首次接管时逐张交接当前图集和材质，模型由原生线程从安装资源读入。独立的 QuickJS 运行时复用场景逻辑、着色器和后处理，直接向桌面子窗口呈现。首帧成功才替换 WebGL 画面，图形设备不兼容时回退。持续运行不录屏、不传回整帧，也不改变帧率上限或模型精度。

静音、无声和可完整移交的录音混音会释放主 WebView。应用仍需要 WebView2 启动和显示操作界面。自定义合成音、未能移交的音源、单独触发道具音的地图等情况保留网页调度，继续由原生窗口绘图。雪山木屋、樱花庭院、自习室、云海飞艇、自助洗衣店、彩窗阅览厅和竹林寺院在有声时保留道具调度。纯音频、2D 壁纸和前台交互窗口保留各自路径。桌面完全被遮挡时停止绘图，有声模式只推进场景与音频控制。退出壁纸会按需重新创建界面和恢复配方、镜头与宠物位置。

构建脚本 `tools/native_deps.py` 首次构建下载并校验 QuickJS-NG 源码、Khronos 头文件和 x64 ANGLE 运行库，缓存于 `tools/out/gles/`。安装包包含 ANGLE 和许可证。需要带 C11 原子操作支持的 Visual Studio 2022 C++ 工具。更新场景逻辑时一并检查 `tools/native_logic.py` 提取的函数和 `src-tauri/src/native_motion.js`。

#### 3D 与动态壁纸回归检查

- `node tools/test_native_motion.cjs` 使用构建出的场景脚本检查 28 张地图的运动、时钟、定位和混音参数。
- `python tools/test_native_wall.py 程序路径 --temporary-desktop --audio --visible --compare --seconds 16` 临时挂载壁纸，模拟始终可见，在相同进程内分别测量 WebGL 和原生路径，再恢复窗口。使用独立测试配置，静音仅施加在最终设备输出端。去掉 `--visible` 即可按实际桌面遮挡情况测试，去掉 `--audio` 可单测静音。

- `python tools/benchmark_windows.py [程序路径] --wallpaper-only` 在独立 WebView2 配置中模拟 1920×1080 的温泉壁纸，按已有 12 帧策略记录可见、遮挡及恢复时的帧率和资源占用。输出的 canvas 为实际绘图尺寸。
- `python tools/test_native_3d.py 旧版程序.exe --record 旧版帧.json` 保存相同初始状态下各地图的日夜帧摘要。用 `python tools/test_native_3d.py 新版程序.exe --compare 旧版帧.json` 检查画面及 D3D11 和 WebGL2 通道选择。此项测试要求能识别 D3D11 硬件适配器。
- `cargo test --manifest-path src-tauri/Cargo.toml hardware_shadow_and_mesh -- --ignored` 使用温泉模型测试本机 D3D11 硬件绘制。
- `python tools/test_3d_memory.py` 检查写实材质层随切图、节日开关和深度休眠释放。贴图层数只反映这一组资源，显卡驱动可能继续持有缓存。
- `python tools/test_3d_pixels.py 旧版farm3d.js路径` 对比全部地图的固定昼夜画面。运行前保留旧版 `dist/desktop/farm3d.js`，再执行 `python tools/build_desktop.py`，两版需使用相同的模型和材质。修改 `58_art_direction.js` 中的采样时，同步检查 `58_dioramas.js` 的 `dioramaScanLayers`，包括共享的地形和水岸函数。
- `python tools/test_3d_prepare.py` 检查预热、取消、音频连续性和遮挡唤醒。`python tools/test_3d_festival_rain.py` 检查雨效与反复切换节日后的资源数量。

0.1.2 图标使用 `src/10_sprites.js` 中豆豆的原始像素形象，绿色圆角底板，四角透明。
使用 `python tools/build_icon.py` 可重新导出 SVG、PNG 和包含 16～256px 多尺寸的 ICO（需 Pillow 与 Playwright）。

0.1.3 安装时为现有桌面、开始菜单和本应用的任务栏固定快捷方式指定独立的豆豆图标，并通知 Windows 刷新图标缓存。

0.2.1 支持应用内更新：点击设置齿轮中的“检查更新”，查看更新说明、下载进度，确认后安装并重启。
启动后也会进行低频后台检查。更新前保存当前场景和混音设置，下载或验证失败时保留现有应用。
更新包使用独立签名校验，私钥保存在仓库外。构建、发布及密钥备份说明见 [应用更新文档](docs/UPDATES.md)。

0.2.2 更新检查增加圆环旋转反馈；最新版原位显示，仅有新版本时弹窗。设置按钮和更新入口的红点分别管理，并跨重启保存提醒状态。

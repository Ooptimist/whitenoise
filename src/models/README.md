# 3D 场景模型与材质

## 自习室至盛夏风筝台

这 22 张地图的 `<场景 ID>.diorama.gz` 对应运行时的 `<场景 ID>.dio`，由 `tools/export_dioramas.cjs` 和 `tools/build_blender_dioramas.py` 生成。场景列表见 `build.py` 的 `DIORAMA_SCENES`。编辑原有布局、材质编号或动画轴心后应重新导出对应网格。请将手工编辑的 Blender 工程另存，重建会更新输出目录。

每张地图在 `tools/scenery/<场景 ID>.py` 中提供独立的 `compose(m)`。基础布局来自 Node 导出的网格，`m.body` 是不透明几何，`m.sheets` 保留最后绘制的透明面。新增几何使用 Y 轴向上、正 Z 轴朝向默认相机的场景坐标。静态道具使用材质标记 64 起的编号，把颜色保存在未使用的动画轴心字段中。调整透明面的坐标时保留原有顺序和 UV。Blender 工程保留顶点色、材质标记、环境遮蔽和动作编号，昼夜灯光、着色、宠物和实时动画由应用执行。

自习室在 `tools/scenery/study.py` 内重建室内与校园，跳过通用远景。书页、钟面和公告栏的印刷内容由 `src/58_art_direction.js` 的 `createStudyPrints` 在运行时生成。挂钟和风扇的动画部件复用 UV 保存颜色，材质编号加 40。春节金橘与夏日荷塘共用 `tools/scenery/props.py` 内的 `kumquat`。春节金橘的材质编号加 64，切换节日时由着色器控制整株显示，节日装饰层会跳过原先的通用盆栽。调整书桌、座椅、灯具、墙饰或花盆位置时，请同步更新 `readingRoom` 中对应的光照和接触阴影坐标。

夏日荷塘的栈桥、柳岸、稻田和远山均由 `tools/scenery/pond.py` 构建。水位为 Y = −0.14，倒影矩阵位于 `src/58_dioramas.js` 的 `createPondMirror`，调整水位时需同步修改反射平面。应用按视角、风格和光照等状态缓存一张 768 × 432 的倒影。水波和涟漪逐帧扰动采样坐标，固定机位时水车等动态部件在倒影中的姿态不会逐帧更新。荷叶、花瓣与屋顶在日照深度贴图中投影，水面、风吹柳条和水车保留在动画层。

- 游戏美术与照片写实共享一份索引网格。生成时使用 Blender 倒角、法线平滑和静态几何的射线遮蔽烘焙。工程内的材质为编辑用的色板预览，实时扫描材质、透明裁剪与动画由 WebGL2 处理。
- `DIO1` 文件头依次记录顶点数、索引数、静态索引数与透明片索引数。每个顶点占 32 字节，包含坐标、法线、UV、图集位置、表面类型、动画部件、轴心和遮蔽值。三角形按静态、动态、透明顺序排列，以 32 位差分索引保存。
- 实景材质和部分户外场景的林地全景共用下文的 Poly Haven 离线资源。仅在选择实景时读取。阴影缓冲在各地图间复用，固定镜头节能时仅保留当前视角的颜色、法线和深度缓存。

## 乡间小院至樱花庭院

小院的两份网格由 `tools/build_blender_farm.py` 生成。原版游戏美术读取 `courtyard.mesh.gz`，照片写实读取 `photo.mesh.gz`、`photo.materials` 和 `photo.light.gz`。日常构建与运行都直接使用本地文件，不访问外部素材库。

小镇模型由 `tools/build_blender_town.py` 创建，输出 `town.mesh.gz`、`town-photo.mesh.gz`。街道的窗光和路灯使用独立烘焙的 `town-photo.light.gz`。写实风格共用已有材质数组，街区远景由屋顶、钟楼和程序天空构成。两种风格中的电车和钟针在运行时更新。模型生成和烘焙命令见[项目说明](../../README.md)。

森林营地由 `tools/build_blender_camp.py` 创建，输出 `camp.mesh.gz` 和 `camp-photo.mesh.gz`。使用 `--camp` 运行烘焙脚本，生成 `camp-photo.light.gz`。帐篷、茶具、路牌和灯串使用分面光照贴图，地表使用世界坐标采样。灯串、提灯和帐内照明参与烘焙，活动篝火、火星与水面反射由应用绘制。

海边灯塔由 `tools/build_blender_sea.py` 创建，输出 `sea.mesh.gz` 和 `sea-photo.mesh.gz`。使用 `--sea` 烘焙 `sea-photo.light.gz`。塔身、环廊、小屋与阳伞分别展开光照贴图。灯室、海面、浮标、渔船和沙滩球在运行时更新，天空与海面的日月位置共用同一组参数。

雪山木屋由 `tools/build_blender_cabin.py` 创建，输出 `cabin.mesh.gz` 和 `cabin-photo.mesh.gz`。使用 `--cabin` 烘焙 `cabin-photo.light.gz`。墙面、壁炉、书架和茶具分别展开光照贴图。炉火与余烬在运行时绘制，固定灯光单独烘焙。近侧墙面与挂件共用剖面裁剪中心，木屋内的积雪仅用于窗台。

樱花庭院由 `tools/build_blender_garden.py` 创建，输出 `garden.mesh.gz` 和 `garden-photo.mesh.gz`。使用 `--garden` 烘焙 `garden-photo.light.gz`。茶室、檐瓦、石灯与竹篱使用分面光照贴图，溪流与锦鲤在运行时绘制。两种风格的樱花使用分层的垂樱枝条与实拍花簇纹理，沿用同一份本地材质和透明度遮罩。

`tools/blender_scenery.py` 提供公共几何体、杉树、草簇和网格导出。两种构建都读取 `build.py` 中的 `model_files()`，桌面按需请求，单文件直接嵌入。

## 樱花实拍材质

`garden-sakura.webp` 仅在选择樱花庭院的 Blender 风格时加载。花簇已按枝条方向分组、提取透明度并统一色调。原始摄影作品均按 [Unsplash License](https://unsplash.com/license) 使用。下表列出摄影师、作品与重建用文件名。

| 摄影师 | 实拍来源 | 本地原图 |
| --- | --- | --- |
| LIM ENG | [清水寺垂樱，京都](https://unsplash.com/photos/weeping-cherry-tree-in-full-bloom-against-blue-sky-S-M_T-hN5jE) · [纹理输入](https://images.unsplash.com/photo-1775113230147-ac14609112a0?w=1376&q=91&fm=jpg) | sakura5.jpg |
| Dayana Silva Lima | [重叠的粉色花簇](https://unsplash.com/photos/cherry-blossoms-on-tree-branches-mNTEQHoqXJs) · [纹理输入](https://images.unsplash.com/photo-1786070607374-ff14a6a92e8c?w=1376&q=91&fm=jpg) | sakura4.jpg |
| Raymond Yeung | [逆光花枝，京都](https://unsplash.com/photos/pink-cherry-blossoms-bloom-against-a-clear-blue-sky-nTrzQkMJ1iM) · [纹理输入](https://images.unsplash.com/photo-1774078454849-d87ca4c29773?w=1376&q=91&fm=jpg) | sakura2.jpg |

重建材质时，将表中三份纹理输入按对应文件名放进 `tools/out/garden/sources/`，执行 `python tools/pack_sakura.py`，再生成庭院模型和烘焙光照。普通构建不需要原图或联网。

## 材质来源

模型主体由 Blender 脚本创建。贴图来自 [Poly Haven 的 CC0 资产库](https://polyhaven.com/license)。远景为全景照片，院子、建筑、近景树木和地表使用可旋转的三维几何体。植被使用带透明遮罩的枝叶和草簇，火焰使用程序着色。窗光、季节、投影、景深和雨雪以应用内实时渲染为准。

| 贴图 | 作者 |
| --- | --- |
| [Rough Wood](https://polyhaven.com/a/rough_wood)、[White Plaster Rough 01](https://polyhaven.com/a/white_plaster_rough_01)、[Roof Slates 02](https://polyhaven.com/a/roof_slates_02) | Rob Tuytel |
| [Grass Ground](https://polyhaven.com/a/grass_ground) | Charlotte Baglioni |
| [Lichen Rock](https://polyhaven.com/a/lichen_rock)、[Tree Small 02](https://polyhaven.com/a/tree_small_02) | Rico Cilliers |
| [Pine Bark](https://polyhaven.com/a/pine_bark) | Dimitrios Savva |
| [Forest Ground 04](https://polyhaven.com/a/forest_ground_04)、[Fir Tree 01](https://polyhaven.com/a/fir_tree_01)、[Grass Medium 01](https://polyhaven.com/a/grass_medium_01) | Rob Tuytel、Rico Cilliers |
| [Misty Pines](https://polyhaven.com/a/misty_pines) | Greg Zaal |

## 重新生成

只改模型时直接执行，已有的材质包会写入可编辑工程。

```sh
blender -b -t 6 --factory-startup --python-exit-code 1 -P tools/build_blender_farm.py -- --photo
blender -b "tools/out/photo/林间小院.blend" -t 6 --python-exit-code 1 -P tools/bake_farm_light.py -- 48
```

照片写实网格和光照文件按网格校验值及三角形顺序配对，修改模型后需重新烘焙。第二条命令用 Cycles 在 CPU 上采样 48 次，在临时场景中使用中性漫反射材质，分别计算天空漫射光与固定暖灯的直接和间接照明。1024×2048 双通道贴图的一半按建筑表面展开，另一半覆盖院落中心 32 米见方的地面。应用按当前昼夜和天气调节两路亮度，实时计算太阳投影和动态效果。

烘焙脚本保留原始工程，将中间结果写入 `tools/out/photo/cycles.npz`，自动调用 `tools/pack_farm_light.py` 生成压缩数据。仅调整滤波或编码时，可在项目根目录使用带 NumPy 的 Python 单独运行打包脚本。

只有重新打包贴图时才需要准备原始 JPG。将表中七种表面材质的 1K JPG 以 `<资源ID>_Diffuse.jpg`、`<资源ID>_nor_gl.jpg`、`<资源ID>_arm.jpg` 命名，三组植被的颜色和遮罩按 `tools/pack_farm_materials.py` 中的 FOLIAGE 名称加 `.jpg` 后缀，Misty Pines 使用色调映射版 `misty_pines.jpg`。放入 `tools/out/photo/` 后运行 `python tools/pack_farm_materials.py`。需要 Python Playwright 和 Edge。脚本按着色器顺序打包 18 层 WebP，法线的 XY 与粗糙度共用一层。

### 列车车厢

列车的座椅、车身、行李、站牌、近景树木、村舍和电线杆由 `tools/scenery/train.py` 建模。运行 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- train` 可以重建模型及可编辑的 `tools/out/dioramas/train.blend`。座号和虚构的山岚线站点由应用在首次加载时绘入图集。

照片写实模式的远山来自 Andreas Mischok 的 [Alps Field](https://polyhaven.com/a/alps_field)（Poly Haven，CC0）。原始 [Tonemapped JPG](https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/alps_field.jpg) 保存到 `tools/out/rail/alps_field.jpg` 后，可用 Python Playwright 和 Edge 运行 `python tools/pack_train_panorama.py` 重建 4096×2048 的 `train-valley.webp`。应用离线加载这张贴图，近处的路基和地物独立建模，行驶时以不同速度移动。

### 星际空间站

`tools/scenery/space.py` 生成分段耐压舱、舷窗、地月球体、卫星、操作台和机械臂。运行 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- space` 输出 `space.diorama.gz` 和 `tools/out/dioramas/space.blend`。工程中按英文名分别保存八组行星及其基础纹理，默认只显示地球组和舱体。动态云层、夜灯、大气、仪器显示和扫描动画由应用实时计算，轨道参数与仪表为场景美术设计，天体大小及距离采用观景构图比例。

| 离线文件 | 图像来源 |
| --- | --- |
| space-{mercury,venus,mars,jupiter,saturn,uranus,neptune}.jpg、space-rings.png | [Solar System Scope](https://www.solarsystemscope.com/textures/)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。使用 2K 全球贴图，金星使用 venus_atmosphere，土星环使用 saturn_ring_alpha。原文件更名，在着色器中调整色彩、光照、投影及环带阴影。 |
| space-{phobos,io,titan,titania,triton}.jpg、tools/scenery/phobos.npz | NASA Science 的 [火卫一](https://science.nasa.gov/resource/phobos-mars-moon-3d-model/)、[木卫一](https://science.nasa.gov/resource/io-3d-model/)、[土卫六](https://science.nasa.gov/resource/titan-3d-model/)、[天卫三](https://science.nasa.gov/resource/titania-3d-model/)和[海卫一](https://science.nasa.gov/resource/triton-3d-model/)模型。使用压缩后的表面贴图，火卫一额外保留简化的非球形网格和 UV。 |
| space-earth.png | NASA GSFC / SVS [Blue Marble](https://svs.gsfc.nasa.gov/2915/)，[2048 像素原图](https://svs.gsfc.nasa.gov/vis/a000000/a002900/a002915/bluemarble-2048.png) |
| space-clouds.jpg | NASA GSFC [Blue Marble 云层](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/)，Reto Stöckli、Robert Simmon。[原始来源记录](https://github.com/Depal-Jakub/orbital-bloom/blob/main/ASSET_INVENTORY.md)和[云图镜像](https://github.com/Depal-Jakub/orbital-bloom/blob/main/public/assets/earth-clouds-2048.jpg) |
| space-night.jpg | NASA Earth Observatory / Joshua Stevens，Suomi NPP VIIRS 数据由 Miguel Román、NASA GSFC 提供。[Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) |
| space-moon.jpg | NASA GSFC / Arizona State University / LRO，Ernie Wright [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/)，[LROC 色彩图（本站打包的响应为 1280×640）](https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_2k.jpg) |

如需更新素材，将上表对应的七张 2K 行星贴图、土星环 PNG 和五个 GLB 原名放入 `tools/out/planets/`，运行 `blender -b --factory-startup --python-exit-code 1 -P tools/pack_space_bodies.py`，再生成空间站模型。使用仓库已有的贴图和火卫一网格重建时无需下载。

## 云海飞艇

`tools/scenery/airship.py` 生成船身、气囊、螺旋桨、缆索、舷窗及甲板细节，保留 2D 场景对应的舱门、船钟和锅炉。先用 `node tools/export_dioramas.cjs` 更新原始几何数据，再运行 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- airship` 输出 `src/models/airship.diorama.gz` 和 `tools/out/dioramas/airship.blend`。甲板高度为零，船腹向下延伸，运动编号 39 表示尾部双螺旋桨。

游戏美术和照片写实共用 `airship-clouds.webp`。顶部六分之一保存远山的日照、积雪和距离，其余区域按球面方向保存云层的直射光、散射光和透光率。应用根据相机朝向和时段合成远山和云海。只有游戏美术模式会在镜头前叠加近雾，照片写实模式下甲板与宠物始终在云层前方。丝绸纹样、舷窗反射、昼夜光照和动画也由着色器生成。查看最终效果请使用应用内 3D 视图。

更新云层时，运行 `python tools/pack_airship_clouds.py`（需 Rust 编译器与 Pillow）。这会编译本项目的 `tools/bake_airship_clouds.rs` 并离线计算 4096 × 1536 的无损数据图。常规打包直接复用已经烘焙好的文件。

## 自助洗衣店

在项目根目录运行 `node tools/export_dioramas.cjs` 后，使用 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- laundry` 重建 `src/models/laundry.diorama.gz` 和可编辑工程 `tools/out/dioramas/laundry.blend`。游戏美术和照片写实共用 `tools/scenery/laundry.py` 的室内与街道，方块贴图沿用原布局。价目表、钟面、控制面板和包装标签由 `createLaundryPrints` 首次加载时生成。若调整室内位置，请同步更新 `coinWash` 的灯位和接触阴影。三台机器的中心横坐标为 −1.80、1.55、4.90，间距 3.35，高度 1.82。部件 24 使用轴心的第三个分量区分衣物相位。部件 15 和 16 为钟针。玻璃材质 93 至 95 在衣物之后绘制，水线仅用于前两台洗衣机。

## 竹林寺院

运行 `node tools/export_dioramas.cjs` 后，使用 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- bamboo` 重建 `src/models/bamboo.diorama.gz` 和可编辑工程 `tools/out/dioramas/bamboo.blend`。钟亭、禅殿、石阶、庭院与竹林由 `tools/scenery/bamboo.py` 建模。竹林沿庭院外缘分六层环绕。近处的竹节、单叶和枝条有独立几何，远竹用纵向纹理坐标标记节位。细叶簇、楹联和匾额使用 `createMonasteryPrints` 在应用内绘制的图集。Blender 工程用于编辑几何，完整的材质与光照需在应用中预览。

林冠和石径间的斜光由 `monasterySurfaceGLSL` 中的 `groveAir` 和庭院地面光照共同表现。枝叶图集的枝条起点位于每格左边缘的中点，对应 `plume` 中折面的根部。

竹竿、枝梢和叶片共用一个方位角，存放在图块编号的两个半字节中。镜头旋转时按整株让出视线。不要对这些编号应用通用图块动画。部件 8 为古钟和撞木，部件 9 为檐上小鸟。莲池反射面高度为 0.061，调整水面时同步修改 `createPondMirror` 调用和镜像裁切高度。台阶高度和节日挂点在 `src/58_farm3d.js` 中分别由 `groundYAt` 和 `syncFestivalBatch` 对齐。固定机位的节能渲染复用静态竹林和倒影，流水、涟漪、香烟与钟仍在动态层。

## 28 张地图的照片写实背景核对

核对入口为 `build.model_files()`、`src/58_photo_farm.js` 中的 `createFarmMaterials` 以及 `src/58_farm3d.js` 与 `src/58_art_direction.js` 中各地图的加载和采样分支。分类只针对场景背景。

| 地图 | 背景处理 |
| --- | --- |
| 雨夜玻璃温室、沙漠风塔驿站、山间露天温泉、深海海底隧道、溶洞地下河、高原气象站 | 使用本地 Blender 网格，已停用 7 张生成式背景图和温泉枝叶图集 |
| 老式印刷工坊、凌晨夜渡码头 | 使用 `waterfront.py` 构建街区和江岸，已停用 4 张生成式背景图 |
| 乡间小院、森林营地、樱花庭院 | 使用 Poly Haven 的 Misty Pines 实拍林地全景，前景独立建模 |
| 列车车厢、盛夏风筝台 | 使用 Poly Haven 的实拍远山或天空，详见各地图条目 |
| 云海飞艇 | 云层散射与远山光照数据由程序离线计算 |
| 星际空间站 | 天体网格采样天文图像和表面数据 |
| 小镇街角、海边灯塔、雪山木屋、自习室、夏日荷塘、自助洗衣店、竹林寺院、河谷水磨坊、极光冰湖、巨菇灯径、老钟塔机芯阁、彩窗光廊 | 未发现生成式背景图。使用场景几何、程序着色和物件材质 |
| 旧戏院放映室 | 室内场景由网格构成，电影画面和海报仍用于银幕和墙面 |

## 六张地图的 Blender 远景

`tools/scenery/landscape.py` 在各自近景之后生成室外环境。运行 `node tools/export_dioramas.cjs` 后执行

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- greenhouse desert hotspring deep karst weatherstation
```

可编辑工程保存在 `tools/out/dioramas`，远景按用途建立顶点组。导出 DIO1 前按比例压缩第 11 行坐标，运行时恢复米制，近处精度为 1/1024 米，远处为 1/64 米。该行的 110 至 118 号材质表示地形、山岩、水、树干、树冠、石块、花木、铁件和灯。119 仅用于着色器计算空旷天空或海水的颜色，不载入图像，也不写入 Blender 工程的面。四个支洞沿用主洞的暗底。运行时更新的雨滴、雾、水波和灯光在应用内预览。

`build.RETIRED_SCENERY` 列出的旧图不再打包。桌面版构建会清理旧输出目录下的对应文件。实拍全景、物件表面材质、版画和电影内容与这组背景分开管理。

## 雨夜玻璃温室

运行 `node tools/export_dioramas.cjs` 后用 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- greenhouse` 重建 `greenhouse.diorama.gz` 和 `tools/out/dioramas/greenhouse.blend`。几何与地砖接触阴影由 `tools/scenery/greenhouse.py` 生成，实时玻璃、花瓣、叶片和金属材质在 `greenhouseSurfaceGLSL` 中。窗外由 `landscape.greenhouse` 建立草坪、花径、双排铁拱、花篱、树冠、杉林和庭灯。玻璃高光与雨珠采用天空和地面颜色近似。

图块列 1 至 4 对应左右侧墙、后墙、前墙，5 和 6 为左右屋坡。修改屋架尺寸时同步调整顶点着色器的镜头剖切面。部件 40 为循环风机。材质 84、85 分别为立面与屋顶玻璃，单独在透明层绘制，雨痕使用世界坐标。照片模式下地面倒影复用 `createPondMirror`，自动旋转时跳过倒影绘制。运行 `python tools/test_blender_dioramas.py --offline` 验证资源和绘制批次。

## 沙漠风塔驿站

运行 `node tools/export_dioramas.cjs` 后用 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- desert` 重建 `desert.diorama.gz` 和 `tools/out/dioramas/desert.blend`。驿站、院内物件、树木和近处沙地在 `tools/scenery/desert.py` 中生成。`landscape.desert` 生成错落的弧状沙脊，分别采样迎风长坡、陡峭背风坡和丘间地带。顶点 UV 保存坡面分区与高度权重，应用按法线确定受光并按距离增加沙尘散射。造型参考 [Erg Chebbi 的沙丘实拍](https://www.hashtag59.com/hashtag-59-blog/2022/10/5/morocco-day-hikes-the-sahara-desert)。

材质 78 的 UV 分量分别记录接触阴影与外围坡度权重，院落内地面高度为零，坐标超过 16 的网格向外延伸。材质 79 跟随相机。固定机位可复用静态层，水面 76、篷布和穗子 88 至 90、椰叶 91、风铃 92、风滚草 93 和水滴 95 留在动态层。材质 94 是跟随风滚草的透明阴影，单独最后绘制。调整帐篷尺寸时需同步修改顶点着色器的锚点。运行 `python tools/test_blender_dioramas.py --offline` 验证绘制顺序和资源。

## 山间露天温泉

运行 `node tools/export_dioramas.cjs` 后用 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- hotspring` 重建 `hotspring.diorama.gz` 和 `tools/out/dioramas/hotspring.blend`。模型和接触阴影由 `tools/scenery/hotspring.py` 生成，应用内的矿物泉水、屋瓦、木石和灯光由 `onsenSurfaceGLSL` 绘制。山坡与林带由 `landscape.hotspring` 建立。中景树冠用几何枝簇叠加原有的 Poly Haven 枝叶扫描材质。池边平台参考 [宫城林间温泉实景](https://hanako.tokyo/travel/355440/)，`hotspring.terrace` 生成 44 排带倒角的木板，板面高 0.009，板缝下保留连续的基层。杉枝、红枫、青枫与蕨叶由 `hotspring.foliage` 构造折面，随树干一起剖切。

水面高度为 0.024，修改时需同步调整镜像裁切高度和 `createPondMirror` 的反射平面。固定视角下缓存山林、庭院和反射，自动旋转时停用二次反射绘制。材质 76 为水面，84 为暖帘，92 至 95 为水柱、水花、蒸汽和炭火，97 为水面落叶，98 为池边木板。部件 42 表示木托盘及其上的整套器皿。部件 100 至 355 按树根所在方位编码，使整株树能随相机转动让开视线。蒸汽面在透明层最后绘制，颜色通道记录朝向相机的旋转中心。运行 `python tools/test_blender_dioramas.py --offline` 核验离线资产与绘制批次。

## 凌晨夜渡码头

运行 `node tools/export_dioramas.cjs` 后，用 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- nightferry` 生成 `nightferry.diorama.gz` 和 `tools/out/dioramas/nightferry.blend`。建模脚本位于 `tools/scenery/nightferry.py`。候船亭、栈桥、河堤、浮标、渡轮和跳板都是网格。河道、岸线、仓库、楼群、桥梁、吊机、行道树和山脊由 `tools/scenery/waterfront.py` 生成，按世界坐标建模。标牌 96 至 101 由 `createHarborSigns` 绘制。天空由 `waterfrontGLSL` 按相机方向与时段计算。

河道沿 X 轴从 −432 到 +432 米，码头处河岸分别位于 Z = −142 和 +34 米。水面 76 的静水高度为 −0.376 米，与倒影平面保持一致。码头附近用细网格模拟起伏，远处逐步放大网格间距。栈桥 89 与桥面 78 同坡度接入近岸。渡船 50、浮标 51、跳板 52 和江面 54 进入动态批次。相机静止时缓存岸线和固定物体倒影，渡船倒影单独更新。自动环绕时以反射方向的天空色近似。船班与 2D 共用 43 秒周期，12 至 24 秒靠岸。水流、尾波、船灯和岸灯在 `wharfSurfaceGLSL` 中合成。

## 深海海底隧道

运行 `node tools/export_dioramas.cjs` 后用 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- deep` 重建 `deep.diorama.gz` 和 `tools/out/dioramas/deep.blend`。舱体、潜水装备、海床、珊瑚和生物由 `tools/scenery/deep.py` 生成。海底沟壑与错落的礁柱、珊瑚层由 `landscape.deep` 建立。按深度和视线方向计算水下散射。

环形窗体半径为 14.612，Z 轴比例为 0.826。材质列与行编码弧段，0 至 63 表示立柱和礁石，64 至 127 表示俯视时整组移开的舱顶。舱顶灯、舷窗和海底景物要按所属弧段一起更新。60 至 62 号运动部件依次为阀门、风机和巡检机器人，70 至 96 号为鱼群、蝠鲼和水母，100 至 108 号为悬浮颗粒和气泡。局部坐标用于摆尾、扇翼和触须形变。动态批次包含声呐和波形屏，材质 92 至 96 的透明物体在最后绘制。请运行 `python tools/test_blender_dioramas.py --offline` 检查几何位置、绘制顺序和省电缓存。

## 老式印刷工坊

运行 `node tools/export_dioramas.cjs` 后使用 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- printshop` 重建 `printshop.diorama.gz` 和可编辑的 `tools/out/dioramas/printshop.blend`。工坊由 `tools/scenery/printshop.py` 生成。四组墙面和屋顶分别使用图集坐标 (0–4,13) 标记，窗框、窗景、玻璃、搁架与墙面一同让开镜头。材质 85 单独绘制窗上雨雪，运动组 50–60 依次用于飞轮、时分针、钟摆、五幅晾纸、印章和压板。调整模型位置时需同时更新顶点着色器转轴、`inkBench` 座位和 `letterpressSurfaceGLSL` 中的灯光与落影。

四面窗外的街区、钟楼、树冠、石路和坡屋顶由 `tools/scenery/waterfront.py` 生成。玻璃后没有街景图层。工坊与码头共用扩展距离网格，第 11 行图集标记对应 1/64 米的位置精度，Blender 工程与运行时在加载时恢复实际尺寸。其他物件仍用 1/1024 米。应用按街区位置隐藏靠近相机的外墙与街道，避免进入房内的视线被近景挡住。

原有的 `print-proofs.png` 是工坊内六幅木刻版画的美术图集，由 OpenAI 图像生成工具制作，仅用于纸面与画框。钟面、字模、标签和账页由 `createPressSpecimen` 绘制。运行 `python tools/test_blender_dioramas.py --offline` 核验几何范围与分批绘制。

## 溶洞地下河

用 `node tools/export_dioramas.cjs` 准备原图数据，再运行 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- karst`，生成 `karst.diorama.gz` 和可编辑的 `tools/out/dioramas/karst.blend`。几何由 `tools/scenery/karst.py` 生成。洞底、石笋和堤岸伸至主河面以下，河面、落水和缓存倒影统一使用 Y = −0.56。图集坐标的第 0 至 7 行标记岩壁和拱顶的分段，随镜头隐藏近侧洞壁时同时隐藏附着物。

`karst-limestone.png` 是原有的 OpenAI 石灰岩表面材质。四个方向均由 `landscape.karst` 生成弯曲的支洞、拱顶和石柱，远端水面沿用主河面的着色与倒影。应用在 `grottoSurfaceGLSL` 中处理三向岩石贴图、浅滩、倒影、游鱼、涟漪和灯光，勘测图与路牌由 `createSurveyMap` 绘制。材质 76、83、86 是河面、石池水面和灯芯，运动组 50 至 53 是三处滴水和翻动的地图。材质 90 和 93 分别是透明水流与灯晕。调整滴水位置时同步更新着色器中的落点及下落距离。

## 旧戏院放映室

运行 `node tools/export_dioramas.cjs` 准备原图数据，再用 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- projection` 生成 `projection.diorama.gz` 和可编辑的 `tools/out/dioramas/projection.blend`。在 `tools/scenery/projection.py` 中，镜头出口 PUPIL 指向银幕中心 CENTER，片盘和镜筒在同一局部坐标系下建模，支座保持水平。调整机位时同步修改 `58_farm3d.js` 内片盘的旋转轴和轴心。图集坐标的第 13 行标记四面墙及天花板的剖切组。运动组 50、51、52 分别对应供片盘、收片盘和排风扇。材质 79、84 和 85 分别是银幕、镜片和透明光束。

`cinema-films.png` 和 `cinema-posters.png` 用 OpenAI 图像生成工具制作，按场景加载。前者按 2D 片单顺序排成两行两列，后者为两行三列的复古海报。应用通过 `cinemaSurfaceGLSL` 添加海面反光、蒸汽、极光、雪花和胶片颗粒。换片时间、片盘转动和放映状态来自 2D 场景的 environment。Blender 文件用于修改几何，最终的灯光、贴图与动态效果在应用内查看。

## 高原气象站

使用 `node tools/export_dioramas.cjs` 准备原始数据，再执行 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- weatherstation`，生成 `weatherstation.diorama.gz` 和可编辑的几何文件 `tools/out/dioramas/weatherstation.blend`。模型由 `tools/scenery/weatherstation.py` 构建。半径 12.8 以内为水平工作区，外围为高低起伏的草甸与岩坡。材质 78 是地表，80 至 87 包括岩石、墙面、屋顶、太阳能板、穹顶、窗玻璃、站牌和风向袋。

`landscape.weatherstation` 以昆布地区高程网格生成山地。山体缩放、近处谷底、湖岸和观测平台均为美术改编。离线在 Blender 内计算山脊遮蔽与坡度，顶点 UV 保存结果，实时着色器依据高度、坡向与岩层变化计算积雪。

`tools/scenery/khumbu.dem.z` 只在建模时使用，包含 768 × 768 个以米为单位的高程值（小端有符号 16 位整数，zlib 压缩）。普通构建不需要联网。如需更新数据，装好 Pillow 后运行 `python tools/pack_khumbu.py`。来源为 [Mapzen Terrain Tiles · AWS Open Data](https://registry.opendata.aws/terrain-tiles/) 的 Terrarium 数据，缩放级别 11，横向编号 1517 至 1519，纵向编号 858 至 860。[数据来源说明](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)中列出的全球 GMTED2010 与 SRTM 高程数据由美国地质调查局提供。Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.

`alpine-ground.png` 是原有的 OpenAI 地表材质图集。站牌、气压表与记录簿由 `createMetLabels` 绘制。应用中使用 `alpineSurfaceGLSL` 计算日夜光照、反射、积雪和湿地表。调整仪器位置时同步更新 `58_farm3d.js` 中运动组 50 至 53 的转轴和基准位置，依次对应风杯、风向标、风袋支架和布套。2D 与 3D 共用转角、风量、站灯开关和记录笔数。

## 河谷水磨坊

使用 `node tools/export_dioramas.cjs` 准备原始数据，执行 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- watermill`。建模脚本为 `tools/scenery/watermill.py`，可编辑几何保存在 `tools/out/dioramas/watermill.blend`。照片写实和游戏美术共用 `watermill.diorama.gz`，灯光、材质与动画由 WebGL 运行时完成。

河面高度为 -0.46，水轮围绕 (1.12, 2.03, -1.35) 旋转。部件 50、51、52 分别是水轮、闸板、闸轮。Blender 工程按植被方位、瓦顶、河岸、山体和机械部件分组。部件的原点位于其运动轴心。固定机位下缓存两岸和建筑的倒影，轮叶与水滴不写入静态倒影。

树木和山体由 `tools/scenery/watermill_grove.py` 建模。材质 71、72、74 分别为阔叶枝梢、树干和针叶枝梢，86 至 89 为根、垂柳枝叶、花与草，93 至 95 为三层起伏山地，96 为冷杉的分层枝叶。树木的图块编号保存整株方位，供镜头前方的遮挡处理使用。照片写实模式复用乡间小院的 Poly Haven 扫描材质，枝叶采样贴合各自的枝梢。日夜天空由着色器计算。转动镜头时的遮挡处理、流水、光照和天气以应用内表现为准。

## 极光冰湖

先执行 `node tools/export_dioramas.cjs`，再用 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- aurora` 生成 `tools/out/dioramas/aurora.blend` 和 `src/models/aurora.diorama.gz`。两种 Blender 风格共用同一份网格。雪松采用 `watermill_grove.fir` 的立体树干与分层枝条，复用现有 Poly Haven 材质中的木材、岩石、树皮和针叶。

建模脚本为 `tools/scenery/aurora.py`。部件 50、51 为铜铃，60 至 91 是轮换使用的足迹。冰面在 Y = -0.16，修改高度时应同步修改倒影平面、行走高度与裂纹位置。固定视角缓存雪岸、树木和山体，天空与冰面实时绘制。应用中的 `auroraLakeGLSL` 按世界方向计算极光，冰面按反射方向采样同一组光幕。Blender 工程中的两层发光曲面用于 Cycles 静态预览。动态极光、足迹、仪表和日夜切换以应用内显示为准。

## 巨菇灯径

先执行 `node tools/export_dioramas.cjs`，再运行 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- glowgrove`。建模脚本 `tools/scenery/glowgrove.py` 输出可编辑的 `tools/out/dioramas/glowgrove.blend` 与应用使用的 `src/models/glowgrove.diorama.gz`。游戏美术和照片写实共享这份网格，照片写实复用本项目的 Poly Haven 草地、岩石、木板和树皮材质。

主菇的菌褶为 84 道放射状褶片，UV 的横轴表示方位，纵轴表示从菌柄向外的归一化半径。外圈菌群在图块通道存放整株方位，镜头转动时裁去近侧挡住视线的巨菇。长椅和露池与像素场景中的座位和水滴位置相对应。Blender 使用 Cycles 发光材质与体积雾预览，应用使用 `giantGroveGLSL` 计算林雾、透光、潮湿高光及林下彩色照明。

灯光开关进入静态缓存键。部件 50 是弹弹菇，材质 93 和 94 是落下的水滴和波纹，91、92、98、100 分别是萤火、灯珠光晕、弹跳孢子和伞下柔光。它们在静态层之后绘制，动画时间不参与缓存键。夜景的局部光照以菌灯位置为中心计算，修改主菇或石盆位置时需同步调整着色器中的光源和水面中心。

## 老钟塔机芯阁

先执行 `node tools/export_dioramas.cjs`，再运行 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- clocktower`。建模脚本为 `tools/scenery/clocktower.py`，产出可编辑的 `tools/out/dioramas/clocktower.blend` 和供应用加载的 `src/models/clocktower.diorama.gz`。工程中的 12 秒关键帧用于检查传动和轴心。应用内由 2D 场景的时钟、齿轮、钟摆和上弦状态驱动。两种 Blender 风格共用网格，照片写实复用已有的 Poly Haven 木纹、抹灰和屋面材质。

运动部件的 UV 存放运行时世界坐标中的 XY 轴心，绕 Z 轴转动。部件 50 至 54 是 28、19、15、19、15 齿的五枚齿轮，节圆半径为齿数乘以 0.079，55 是钟摆，56 至 60 是两只钟的指针，61 是上弦钥匙。修改布局时需同步调整 `clockLoftGLSL` 中的轴承阴影。材质 95 和 96 分别为浮尘和壁灯光晕。固定机位下静态场景与活动部件分开绘制。

图块纵坐标 13 和 12 分别标记室内和窗外网格，横坐标 0 至 4 依次指后墙、西墙、入口、东墙和天花。切开近侧墙体时，挂件和对应窗景随之隐藏。Blender 默认隐藏入口和近侧街景以便从相机检查室内，可在大纲视图恢复 `Front cutaway` 和 `Near rooftops`。

## 彩窗阅览厅

先执行 `node tools/export_dioramas.cjs`，再执行 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- glasshall`。可编辑工程为 `tools/out/dioramas/glasshall.blend`。应用使用 `src/models/glasshall.diorama.gz` 和 `src/models/glasshall-lancets.png`。网格由 `tools/scenery/glasshall.py` 构造。室外林木复用了水磨坊的树木建模函数，材质取自项目已有扫描库。工程中默认隐藏入口和近侧庭院，方便从相机查看室内。

`tools/scenery/glasshall_tracery.py` 定义鸢尾、玫瑰、藤蔓图案和主铅条路径。以彩窗平面 Z = -8.56、水平范围 [-11, 11]、高度 [0, 11] 烘焙 2048 × 1024 透光图。应用中 `glassHallGLSL` 按同一坐标计算玻璃、日照投影、抛光地面反射和图谱插画。彩光随场景时间变化，使用近似透光与遮蔽。Cycles 通过透射材质和日光预览，光照与应用实时结果有差异。

半透明批次开头四个四边形为固定窗面，接着是可动窗扇。缓存命中时只重画活动部分。部件 50、51、52、53 分别对应琴键、书页、棱镜和窗扇，55 到 59 对应五支蜡烛。壁灯开关、烛火数量和图谱页码变化需要刷新静态层，连续摆动和翻页进度不进入缓存键。

## 盛夏风筝台

执行 `node tools/export_dioramas.cjs` 后运行 `blender -b --factory-startup --python-exit-code 1 -P tools/build_blender_dioramas.py -- kiteroof`。建模脚本为 `tools/scenery/kiteroof.py`。可编辑工程输出到 `tools/out/dioramas/kiteroof.blend`，应用加载 `src/models/kiteroof.diorama.gz`，与其他场景共用 `photo.materials`。Cycles 预览使用独立天光和风筝摆动关键帧，应用用 WebGL 绘制云层、光晕、日照和动态牵线。

模型的 Y 轴竖直。街区用第 12 行的横坐标记录每栋房屋和每棵树相对相机目标的方位角，单位为一周的 1/256。第 13 行的第 3 列是靠近默认相机的窗台和窗帘，转到斜角时整组隐藏。50 到 53 是风筝，54 到 57 是对应牵线。牵线的 U 坐标记录从固定端到风筝的长度比例。调整 `KITES` 或 `REEL` 后同步更新 `src/58_farm3d.js` 的锚点。60 是线轮，61 和 62 是鸽子，63 是遮阳布，64 是窗帘。应用从 2D 场景读取放飞进度、风的累计时间和互动状态。固定机位下复用静态街区和露台缓存。

照片写实模式的天空取自 [Poly Haven · Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)，原始拍摄 Greg Zaal，纯天空处理 Jarod Guest，CC0。下载 4K HDR 后执行 `blender -b --factory-startup --python-exit-code 1 -P tools/pack_kiteroof_sky.py -- <HDR 文件路径>`，在本地输出 `src/models/kiteroof-sky.webp`。经纬全景只保留仰角 0° 到 45° 的 4096 × 512 区间。应用从相机方向采样，横向环绕，按风的累计时间漂移，按昼夜和天气重新着色。背景合成时复用飞艇全景的纹理槽，静态城镇无需刷新。游戏美术仍使用程序云。

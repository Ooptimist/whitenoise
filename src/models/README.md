# 乡间小院的模型和材质

两份网格由 `tools/build_blender_farm.py` 生成。原版游戏美术读取 `courtyard.mesh.gz`，照片写实读取 `photo.mesh.gz` 和 `photo.materials`。日常构建与运行都直接使用本地文件，不访问外部素材库。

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
```

只有重新打包贴图时才需要准备原始 JPG。将表中七种表面材质的 1K JPG 以 `<资源ID>_Diffuse.jpg`、`<资源ID>_nor_gl.jpg`、`<资源ID>_arm.jpg` 命名，三组植被的颜色和遮罩按 `tools/pack_farm_materials.py` 中的 FOLIAGE 名称加 `.jpg` 后缀，Misty Pines 使用色调映射版 `misty_pines.jpg`。放入 `tools/out/photo/` 后运行 `python tools/pack_farm_materials.py`。需要 Python Playwright 和 Edge。脚本按着色器顺序打包 18 层 WebP，法线的 XY 与粗糙度共用一层。

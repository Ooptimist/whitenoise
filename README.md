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

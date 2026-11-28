# 2D Animation Studio

使用代码制作 2D 动画与短篇故事的实验项目。

## 项目约定

**每个故事一个独立目录。** 故事自己的 HTML、CSS、JavaScript、素材和制作说明全部放在同一个故事目录中，互不依赖。

## 当前故事

- [001 · 小熊的第二把伞](stories/001-little-bear-second-umbrella/README.md)：16:9、约 24 秒，原生 SVG + CSS + JavaScript。

## 目录结构

```text
2d-animation-studio/
├── README.md
└── stories/
    ├── README.md
    └── 001-little-bear-second-umbrella/
        ├── README.md
        ├── index.html
        ├── styles.css
        ├── app.js
        └── assets/
            └── README.md
```

## 如何运行故事

进入对应故事目录，使用浏览器打开其中的 `index.html` 即可。当前故事无需安装依赖、无需联网，也不需要 AI 视频生成额度。

## 新故事规则

1. 在 `stories/` 下创建新的编号目录。
2. 每个故事包含独立的 `README.md`、`index.html`、`styles.css`、`app.js` 和 `assets/`。
3. 故事专属素材放入自己的 `assets/`，不要散落在仓库根目录。
4. 完成后单独提交，提交信息说明故事名称和改动内容。

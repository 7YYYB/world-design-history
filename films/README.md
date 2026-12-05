# Films Lab — 3D Time-Blocks & Interactive Brand Guidelines

纯静态 HTML + CSS + ES Module 复刻项目，包含两套互相衔接的完整页面：

1. **`index.html`（电影展示页）**
   - 1878 年公版麦布里奇《运动中的马》11 帧点阵动态 Hero（`110 × 72` 网格采样、放映机浮尘场点、0.45 格柔光、`12 fps` 奔跑）
   - Three.js r180 单 Canvas + `setScissor` 多格子渲染的 6 组 **3D 狭缝扫描（Slit-Scan）时间块**：4 侧面 1px 实时像素拖尾 + 内部 20 层 5 秒生命周期时间切片 + 正面实时纹理 + Rec.709 提色 Shader + CSS 模糊动态环境光晕 + 鼠标/滚动阻尼视差
   - 原生 `<dialog>` 影院播放器（带磨砂遮罩、播放/暂停/重播、进度拖动、可选环境音效、2.2s 静止自动隐藏控件）
2. **`brand.html`（18 页交互式活体品牌手册）**
   - 左侧固定目录（实时关键词搜索、章节折叠、滚动高亮、一键 `Copy mark SVG`）+ 顶部面包屑、翻页器与阅读进度条
   - 全部 18 页交互组件：Logomark 切底/拖帧/奔跑/导 SVG、Construction 列数/网格/浮尘点、Wordmark、8 张 Misuse 禁用反例卡、Typography 试打面板、Labels 标签拼装与磨砂药丸、Palette 复制色板、WCAG 2.2 实时对比度计算器、The block 悬停播放、Dot field 任意视频帧转点阵 SVG、Imagery 分屏模糊滑杆、In use 原生灯箱与 Credits

## 本地预览

由于使用原生 ES Modules，请通过任意本地静态服务器打开（项目零构建、零外部运行依赖，Three.js 已本地内置在 `vendor/`）：

```bash
python -m http.server 8080
```

然后访问：
- 电影展示页：`http://localhost:8080/films-lab/index.html`
- 18 页品牌手册：`http://localhost:8080/films-lab/brand.html`

## 替换成你自己的作品与品牌名

编辑 [`js/config.js`](./js/config.js)：
1. 修改 `BRAND` 中的名称、角色与链接；
2. 给 `FILMS` 中任意影片填入 `videoUrl`（例如 `'./media/my-film.mp4'`）和可选 `stillUrl`，程序会自动切换为原生 `<video>` 播放与 Three.js `VideoTexture` 采样。

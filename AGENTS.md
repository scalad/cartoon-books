# AGENTS.md

## 每个界面都要有：收藏、历史阅读、模式调整

绘本、视频、古诗、汉字、科学绘本，以及以后新加的板块，都必须在顶部导航栏提供下面三项功能，不能隐藏：

- **收藏 ❤️**：可以收藏当前内容，也能查看收藏列表并打开其中一项。
- **历史阅读 📚**：自动记录打开过的内容，包括最近时间和次数，也能打开其中一项。
- **模式调整 🌙**：亮色、暗色、护眼三种主题，统一保存在 `localStorage.pb_theme`，各板块的页面都要跟着切换。

### 嵌入式板块的接入方式

古诗、汉字、科学绘本作为 iframe 嵌在 `index.html` 里，在同一窗口内切换，不跳转到新页面。新增板块时按以下步骤接入：

1. 在 `index.html` 的 `EMBEDDED_VIEWS` 里登记 `frame`、`src`、`app`、`label`、`leave`，并补上 `body.<name>-view` 样式、导航按钮和 iframe。
2. 在子页面暴露 `window.<App>`，至少包含：
   - `catalog()`：返回 `[{id, title, meta}]`
   - `open(id)`
   - `home()`
   - `leave()`
3. 子页面打开某项内容时调用 `parent.embeddedOpened('<name>', id)`，回到列表时传入 `null`。收藏和历史由首页统一保存，存储键为 `pb_embedded_favorites` 和 `pb_embedded_history`。
4. 子页面要读取 `pb_theme`，并支持 `body[data-theme=dark|sepia]`。首页的 `setTheme` 也要同步这个 iframe 的主题。
5. 嵌入时隐藏子页面自带的“返回首页”链接。

## 平板兼容

平板的浏览器内核较旧，所有前端代码都要保持 Chrome 80 能运行的语法。

- 不要使用 `||=`、`&&=`、`??=`、`.at()`、`Object.hasOwn`、`replaceChildren`、`structuredClone`、`canvas.roundRect`。
- 可以使用 `?.` 和 `??`。
- 一旦出现新语法，平板会一直停在“正在加载数据”。

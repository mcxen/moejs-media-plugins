# CDP 与 MoeJS 协议边界

## CDP 只做发现

本地调试使用 Ego 的 Page CDP 会话。cum.st 结构读取采用以下最小命令面：

| 命令 | 用途 |
| --- | --- |
| `Page.enable` | 打开页面生命周期事件 |
| `Page.navigate` | 串行导航到创作者页和文章页，`referrer` 只给主文档 |
| `Network.enable` | 观察页面加载状态 |
| `Network.setBlockedURLs` | 调试时阻止图片、视频、字体下载，只读 DOM |
| `Runtime.evaluate` | 等待 `document.readyState`，读取标签、属性名和 URL 路径 |
| `DOM.getDocument` / `DOM.querySelectorAll` | 可选的结构树读取，不读取正文 |

当前实测（2026-12-14）：

- 创作者页：`50` 个 `/post/` 链接，`52` 个媒体标签。
- 示例文章页：`2` 个媒体标签。
- CDP 结构读取只保留标签、属性名、URL 路径和计数，不输出正文、图片或视频内容。

浏览器请求必须串行，每个页面等待 `interactive` 或 `complete` 后再读取。网络调试不使用 `Network.setExtraHTTPHeaders` 注入 Referer，避免把 Referer 传播到子框架；主文档 Referer 通过 `Page.navigate` 传入。

## MoeJS / `.bar` 插件协议

插件采用 ScriptBoard 的 `.bar` 组件协议，而不是把 CDP 权限带进 MoeJS：

```text
<bar>
  <permissions><network origin="https://cum.st" /></permissions>
  <inputs>...</inputs>
  <script><![CDATA[ ...MoeJS ES module... ]]></script>
</bar>
```

- `scheduled(env)` 异步获取列表和详情；`render(env)` 同步返回 `{ tray, panel }`。
- `$ui.createNav` / `$ui.navStack` 提供组列表到媒体组详情的返回栈。
- `h("Image", { src, referer })` 交给 ScriptBoard 的异步图片缓存；视频以封面和“打开原页面”入口呈现，不绕过站点播放器。
- `fetch` 只允许清单声明的 HTTPS origin；插件不读取 Cookie、密码或用户浏览器会话。
- MoeJS 运行时使用独立 runtime 和内存上限；宿主限制 `fetch` 并负责渲染快照。

## 并发和重试

`adapters/request.mjs` 提供可复用的本地获取策略：

- 同一源默认最多 `2` 个并发请求，最小间隔 `450ms`。
- 每次请求默认 `8s` 超时。
- 网络错误以及 `408/425/429/500/502/503/504` 自动重试，默认 3 次。
- 重试使用指数退避和小幅抖动；服务器返回 `Retry-After` 时优先遵守，单次等待上限 8 秒。
- AbortSignal 会取消当前请求和后续重试。

`.bar` 内的获取函数使用同样的语义，但不再打开 CDP，避免插件在 MoeJS 沙箱里拥有浏览器调试权限。

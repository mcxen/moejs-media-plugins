# MoeJS Media Plugins

一个面向 ScriptBoard / MoeJS 的多源媒体浏览插件仓库。插件将文章或帖子视为一个媒体组：

- 组内左右切换图片、视频封面和视频入口。
- 组之间上下切换。
- 面板底部提供轻量的组、媒体和来源控制。
- `content` 作为通用元数据字段保留，当前界面默认不展开文章正文。

## 当前源

| 源 | 适配器 | 插件 |
| --- | --- | --- |
| `cum.st` | `adapters/cum-st.mjs` | `widgets/cum-st/widget.bar` |

创作者页面中的每个 `/post/` 链接被识别为一个媒体组；详情页按 DOM 顺序读取 `img`、`video` 和 `source`。示例配置使用用户提供的创作者页面，插件不会绕过登录、付费墙或站点权限。

## 安装

在 ScriptBoard 中导入 `widgets/cum-st/widget.bar`，或使用仓库的 `index.json` 作为插件市场索引。插件运行在 MoeJS `.bar` 沙箱中，网络权限仅声明 `https://cum.st`。

```sh
npm test
npm run build:index
```

`index.json` 由 `scripts/build-index.mjs` 根据 `widgets/*/widget.bar` 生成，包含文件 SHA-256，便于市场客户端校验插件。

CDP 调试只读取页面结构，不读取正文或媒体内容；协议边界、串行导航和重试策略见 [docs/cdp-moejs.md](docs/cdp-moejs.md)。

## 添加新源

每个源实现同一份纯函数契约：

```js
parseCreatorPage(html, baseURL) // [{ id, url, cover, content }]
parseArticlePage(html, pageURL) // { media: [{ type, url, poster }], content: [] }
```

新源只需要增加 `adapters/<id>.mjs`、`widgets/<id>/widget.bar` 和测试夹具，不改变已有源。Emby 等协议源后续通过相同媒体组模型接入。

## 内容边界

仓库只处理公开页面的结构化元数据、媒体地址和可选内容摘要，不抓取或转存受保护内容，不保存密码、Cookie 或付费令牌。请遵守目标站点的服务条款和所在地法律。

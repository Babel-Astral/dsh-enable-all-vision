# dsh-enable-all-vision

[English](README.md) | 中文

给 DeepSeek Harness（DSH）的模型一键开启图片输入：会话头部工具栏多一个图片图标，
点一下（确认后）就把 profile 的 `cordis.patch.yml` 里所有自定义 provider 的模型
`input` 数组补上 `image`，让每个模型都能收图片。

## 怎么用

1. 会话头部工具栏（右上角图标排）最左边多出一个图片图标 ——
   `conversation.session.header.utilities`，`order: -300`。
2. 点击 → 浏览器确认框 → 确定。
3. 改动**立即生效**（DSH Loader 监听 `cordis.patch.yml` 变更，不用重启）。

## 工作原理

**Host**（`index.js`）

```
POST /dsh-enable-all-vision/toggle   body: { enable?: boolean }
  ├─ 读 profile 的 cordis.patch.yml（DSH_HOME 或 ~/.dsh → profiles/desktop/cordis.patch.yml）
  ├─ 找到 id 为 llm-pi-ai 的那条 patch 行
  ├─ 遍历 config.providers.<name>.models.<id>.input
  │    · 没有 input 数组 → 设为 ['text', 'image']
  │    · 有 input 但缺 image → push 'image'
  │    · 已有 image → 跳过（不会重复）
  ├─ 有改动才写回文件（yaml 解析 + 序列化，其它 patch 项保持原样）
  └─ 返回 { ok, enabled, modified, providers, before, after }
```

`enable: false` 走 `disableVision`，把 `image` 从 `input` 里摘掉（按钮本身只做开启）。

**Client**（`client.js`）

注册 `conversation.session.header.utilities` 槽位的图标按钮，点击 → `window.confirm`
→ 同源 `fetch` 上面的路由 → 用返回的 `before` / `after` 显示「已修改 N 项，当前
X/Y 个模型支持图片」。

## 端点

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/dsh-enable-all-vision/toggle` | `{ enable?: boolean }`（默认 `true`）；返回修改数与前后统计 |

路由过 `connection.requestRejection` 本机认证围栏 —— 能连到端口不等于能改你的配置。

返回体里的统计：

```json
{
  "ok": true, "enabled": true, "modified": 12,
  "providers": ["mianfei", "claude", "work"],
  "before": { "total": 41, "withImage": 5, "providers": [...] },
  "after":  { "total": 41, "withImage": 41, "providers": [...] }
}
```

## 边界（不掩饰）

- 只改 `llm-pi-ai` 下的 provider（自己加的那些 OpenAI 兼容集合）；官方 `llm-deepseek` 不动。
- 已经有 `image` 的模型跳过，不会重复添加。
- 改动是**持久**的：写进磁盘的 `cordis.patch.yml`。要撤销得手动改回来，
  或自己 POST `{"enable": false}`。
- 「支持图片」指模型的 `input` 声明里含 `image` —— 这是 DSH 判定视觉模型的依据。
  模型本身要是真的不支持图片，开了也没用（上游会报错），这点插件管不了。

## 安装

插件管理里从 GitHub 装：

```
chiyuhan59-debug/dsh-enable-all-vision
```

或者 profile 的 `cordis.patch.yml` 加一行：

```yaml
- insert:
    - id: dsh-enable-all-vision
      name: dsh-enable-all-vision
```

**依赖注意**：插件用了 npm 包 `yaml`（`dependencies` 里声明了）。
如果用 `link:` 方式装，要确保插件目录下能解析到 `yaml`
（`pnpm install` / `npm install` 一次，或像本机这样把 `node_modules/yaml`
指向 profile 的 `node_modules/yaml`）。

## 已验证

`selftest.mjs` 13/13 通过：

- `enableVision` / `disableVision` / `visionStatus` 的纯函数行为（补 image、跳过已有、
  无 input 数组时建 ['text','image']）。
- 不碰 `agent-default-model` 等其它 patch 项。
- 序列化后的 YAML 仍可被 `yaml` 解析回来。
- 路由返回 401（挂上了，但没认证时拒绝）。

## License

[MIT](LICENSE)

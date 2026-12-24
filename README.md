# dsh-enable-all-vision

[中文](README.zh.md) | English

One-click "enable image input for every model" for **DeepSeek Harness (DSH)**.

It adds an image icon to the session header utilities. Click it (and confirm), and the
plugin rewrites your profile's `cordis.patch.yml` so every model under your custom
OpenAI-compatible providers gets `image` in its `input` array — every model can then
accept images.

## Usage

1. An image icon appears at the far left of the session header utilities
   (`conversation.session.header.utilities`, `order: -300`).
2. Click → browser confirmation dialog → OK.
3. The change takes effect **immediately** (the DSH loader watches `cordis.patch.yml`,
   no restart needed).

## How it works

**Host** (`index.js`)

```
POST /dsh-enable-all-vision/toggle   body: { enable?: boolean }
  ├─ read the profile cordis.patch.yml (DSH_HOME or ~/.dsh → profiles/desktop/cordis.patch.yml)
  ├─ find the patch row with id "llm-pi-ai"
  ├─ walk config.providers.<name>.models.<id>.input
  │    · no input array   → set to ['text', 'image']
  │    · input lacks image → push 'image'
  │    · already has image → skip
  ├─ write the file only when something changed (parsed/stringified with `yaml`,
  │  every other patch entry preserved as-is)
  └─ return { ok, enabled, modified, providers, before, after }
```

`enable: false` runs `disableVision`, removing `image` from `input`
(the button itself only enables).

**Client** (`client.js`)

Registers an icon button in the `conversation.session.header.utilities` slot;
click → `window.confirm` → same-origin `fetch` to the route → shows
"Modified N entries. X/Y models now accept images." from the returned
`before` / `after` stats.

## Endpoint

| Method | Path | Description |
|---|---|---|
| POST | `/dsh-enable-all-vision/toggle` | `{ enable?: boolean }` (default `true`); returns the change count and before/after stats |

The route is guarded by `connection.requestRejection` local authentication —
reaching the port does not authorise rewriting your config.

Response shape:

```json
{
  "ok": true, "enabled": true, "modified": 12,
  "providers": ["mianfei", "claude", "work"],
  "before": { "total": 41, "withImage": 5, "providers": [...] },
  "after":  { "total": 41, "withImage": 41, "providers": [...] }
}
```

## Scope (not hidden)

- Only `llm-pi-ai` providers (your own OpenAI-compatible set) are touched; the official
  `llm-deepseek` is left alone.
- Models that already declare `image` are skipped — no duplicates.
- The change is **persistent**: it writes to `cordis.patch.yml` on disk. To undo it,
  edit the file back or POST `{"enable": false}` yourself.
- "Supports images" means the model's `input` declaration includes `image` — that is
  what DSH uses to decide a model is a vision model. If the upstream model really
  cannot take images, enabling it will just error at call time; the plugin cannot help
  with that.

## Install

From DSH's plugin manager, install from GitHub:

```
chiyuhan59-debug/dsh-enable-all-vision
```

Or add a row to your profile's `cordis.patch.yml`:

```yaml
- insert:
    - id: dsh-enable-all-vision
      name: dsh-enable-all-vision
```

**Dependency note**: the plugin uses the npm package `yaml` (declared in
`dependencies`). If you install it via `link:`, make sure `yaml` resolves inside the
plugin directory (`pnpm install` / `npm install` once, or point `node_modules/yaml`
at the profile's `node_modules/yaml` like on this machine).

## Verified

`selftest.mjs` — 13/13 checks pass:

- Pure-function behaviour of `enableVision` / `disableVision` / `visionStatus`
  (adds `image`, skips existing, creates `['text','image']` when `input` is missing).
- Other patch entries (e.g. `agent-default-model`) stay untouched.
- The stringified YAML parses back cleanly.
- The route answers 401 when called without authentication (i.e. it is mounted and
  protected).

## License

[MIT](LICENSE)

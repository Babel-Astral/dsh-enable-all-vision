/**
 * dsh-enable-all-vision — browser half.
 *
 * 在会话头部工具栏放一个图标按钮，点击后弹出确认框，确认后调用 Host 路由修改
 * profile cordis.patch.yml，给所有模型的 `input` 数组补上 `image`。
 *
 * @module dsh-enable-all-vision/client
 */

window.__ModuleLoader__.load({
  id: 'dsh-enable-all-vision',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const BASE = '/dsh-enable-all-vision'
    const TOGGLE_URL = `${BASE}/toggle`
    const SLOT = 'conversation.session.header.utilities'
    const ID = 'dsh-enable-all-vision'
    const NS = 'dsh-enable-all-vision'

    const DICT = {
      zh: {
        title: '一键开启所有模型图片',
        confirm: '将修改 profile 的 cordis.patch.yml，给所有模型开启图片功能。确定？',
        busy: '处理中…',
        success: (modified, withImage, total) =>
          `已修改 ${modified} 项，当前 ${withImage}/${total} 个模型支持图片。`,
        error: '失败：',
      },
      en: {
        title: 'Enable vision for all models',
        confirm: 'This will modify the profile cordis.patch.yml to enable image input for every model. Continue?',
        busy: 'Working…',
        success: (modified, withImage, total) =>
          `Modified ${modified} entries. ${withImage}/${total} models now accept images.`,
        error: 'Failed: ',
      },
    }

    const VisionButton = ({ t }) => {
      const [busy, setBusy] = React.useState(false)
      const [result, setResult] = React.useState(null)
      const [error, setError] = React.useState(null)

      const handle = async () => {
        if (busy) return
        if (!window.confirm(t('confirm'))) return
        setBusy(true)
        setError(null)
        setResult(null)
        try {
          const response = await window.fetch(TOGGLE_URL, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enable: true }),
          })
          const data = await response.json()
          if (data.ok) {
            setResult(t('success', data.modified, data.withImage, data.total))
          } else {
            setError(t('error') + (data.error ?? `HTTP ${response.status}`))
          }
        } catch (error) {
          setError(t('error') + String(error?.message ?? error))
        } finally {
          setBusy(false)
        }
      }

      return h(
        'button',
        {
          type: 'button',
          onClick: handle,
          disabled: busy,
          title: t('title'),
          'aria-label': t('title'),
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 28,
            height: 28,
            padding: 0,
            border: 'none',
            background: 'transparent',
            color: 'inherit',
            cursor: busy ? 'wait' : 'pointer',
            borderRadius: 4,
          },
        },
        busy
          ? t('busy')
          : h(
              'svg',
              {
                width: 18,
                height: 18,
                viewBox: '0 0 24 24',
                fill: 'none',
                stroke: 'currentColor',
                strokeWidth: 1.8,
                strokeLinecap: 'round',
                strokeLinejoin: 'round',
                'aria-hidden': true,
              },
              h('rect', { x: 3, y: 5, width: 18, height: 14, rx: 2 }),
              h('circle', { x: 8.5, y: 10.5, r: 1.5 }),
              h('path', { d: 'M21 15l-5-5L5 21' }),
            ),
      )
    }

    const inject = ['slots', 'locale']

    function apply(ctx) {
      const t = (key, ...args) => {
        const dict = DICT[ctx.locale?.current ?? 'zh'] ?? DICT.zh
        const value = dict[key]
        return typeof value === 'function' ? value(...args) : value ?? key
      }

      ctx.slots.inject(SLOT, () =>
        ctx.slots.register({ name: SLOT, id: ID, order: -300 }, () => h(VisionButton, { t })),
      )
    }

    return { inject, apply }
  },
})

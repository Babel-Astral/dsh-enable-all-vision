/**
 * dsh-enable-all-vision — Host half.
 *
 * 用 yaml 包解析 profile 的 cordis.patch.yml，找到 llm-pi-ai 块下所有 provider
 * 的 models 列表，给每个 model 的 input 数组补上或移除 image，写回文件。
 *
 * @module dsh-enable-all-vision
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'

export const inject = ['webServer']

const ROUTE = '/dsh-enable-all-vision/toggle'

/** profile cordis.patch.yml 绝对路径。 */
function profilePatchPath() {
  const home = process.env.DSH_HOME ?? join(process.env.USERPROFILE ?? process.env.HOME ?? '', '.dsh')
  return join(home, 'profiles', 'desktop', 'cordis.patch.yml')
}

/** 找 llm-pi-ai 的 patch 行。 */
function findTarget(patch) {
  if (!Array.isArray(patch)) return undefined
  return patch.find((row) => row?.id === 'llm-pi-ai')
}

/** 开启所有 model 的 image。返回修改的 model 数。 */
export function enableVision(patch) {
  const target = findTarget(patch)
  if (!target?.config?.providers) return { modified: 0, providers: [] }
  let modified = 0
  const providers = []
  for (const [name, provider] of Object.entries(target.config.providers)) {
    const models = provider?.models
    if (!Array.isArray(models) || models.length === 0) continue
    providers.push(name)
    for (const model of models) {
      if (!Array.isArray(model.input)) {
        model.input = ['text', 'image']
        modified += 1
      } else if (!model.input.includes('image')) {
        model.input.push('image')
        modified += 1
      }
    }
  }
  return { modified, providers }
}

/** 关闭所有 model 的 image。返回修改的 model 数。 */
export function disableVision(patch) {
  const target = findTarget(patch)
  if (!target?.config?.providers) return { modified: 0, providers: [] }
  let modified = 0
  const providers = []
  for (const [name, provider] of Object.entries(target.config.providers)) {
    const models = provider?.models
    if (!Array.isArray(models) || models.length === 0) continue
    providers.push(name)
    for (const model of models) {
      if (!Array.isArray(model.input)) continue
      const index = model.input.indexOf('image')
      if (index >= 0) {
        model.input.splice(index, 1)
        modified += 1
      }
    }
  }
  return { modified, providers }
}

/** 统计当前状态。 */
export function visionStatus(patch) {
  const target = findTarget(patch)
  if (!target?.config?.providers) return { total: 0, withImage: 0, providers: [] }
  let total = 0
  let withImage = 0
  const providers = []
  for (const [name, provider] of Object.entries(target.config.providers)) {
    const models = provider?.models
    if (!Array.isArray(models) || models.length === 0) continue
    providers.push(name)
    for (const model of models) {
      total += 1
      if (Array.isArray(model.input) && model.input.includes('image')) withImage += 1
    }
  }
  return { total, withImage, providers }
}

function sendJson(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(value))
}

export function apply(ctx) {
  ctx.inject(['webServer'], (scoped) => {
    const rejected = (req, res) => {
      const connection = scoped.get('connection')
      if (connection === undefined || typeof connection.requestRejection !== 'function') return false
      const rejection = connection.requestRejection(req)
      if (rejection === undefined) return false
      res.writeHead(rejection)
      res.end()
      return true
    }

    scoped.effect(() => scoped.webServer.register({
      kind: 'exact',
      path: ROUTE,
      handler: async (req, res) => {
        if (rejected(req, res)) return
        if (req.method !== 'POST') {
          res.writeHead(405, { Allow: 'POST' })
          res.end()
          return
        }

        let body = ''
        req.on('data', (chunk) => { body += chunk })
        req.on('end', () => {
          try {
            const parsed = body === '' ? {} : JSON.parse(body)
            const enable = parsed.enable !== false
            const patchPath = profilePatchPath()
            const patch = parseYaml(readFileSync(patchPath, 'utf8'))
            const before = visionStatus(patch)
            const result = enable ? enableVision(patch) : disableVision(patch)
            if (result.modified > 0) {
              writeFileSync(patchPath, stringifyYaml(patch), 'utf8')
            }
            const after = visionStatus(parseYaml(readFileSync(patchPath, 'utf8')))
            sendJson(res, 200, {
              ok: true,
              enabled: enable,
              modified: result.modified,
              providers: result.providers,
              before,
              after,
            })
          } catch (error) {
            sendJson(res, 500, { ok: false, error: String(error?.message ?? error) })
          }
        })
      },
    }), 'dsh-enable-all-vision: toggle route')
  })
}

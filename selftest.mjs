/**
 * dsh-enable-all-vision 自检：用 yaml 包解析真实结构的 YAML 片段。
 * 跑法：set ELECTRON_RUN_AS_NODE=1 && "E:\deepseek\DeepSeek Harness.exe" selftest.mjs
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'

import { disableVision, enableVision, visionStatus } from './index.js'

let passed = 0
const failures = []
const check = (name, condition, detail) => {
  if (condition) {
    passed += 1
    console.log(`PASS ${name}${detail === undefined ? '' : ` — ${detail}`}`)
  } else {
    failures.push(name)
    console.log(`FAIL ${name}${detail === undefined ? '' : ` — ${detail}`}`)
  }
}

const SAMPLE_YAML = `- id: agent-default-model
  name: "@deepseek-ai/dsh-agent-default-model"
  config:
    provider: work
- id: llm-pi-ai
  name: "@deepseek-ai/dsh-llm-pi-ai"
  config:
    providers:
      mianfei:
        displayName: 免费站
        models:
          - id: auto
            name: auto
          - id: glm-5.3
            name: glm-5.3
          - id: qwen-3
            name: qwen-3
            input:
              - text
              - image
          - id: kimi-k3
            name: kimi-k3
            input: []
      claude:
        displayName: claude
        models:
          - id: claude-opus
            name: claude-opus
            input: [text, image]
          - id: claude-sonnet
            name: claude-sonnet
            input: [text]
- id: llm-deepseek
  name: "@deepseek-ai/dsh-llm-deepseek-api-key"
  config:
    models: []
`

// 1. 状态统计
const patch = parseYaml(SAMPLE_YAML)
const before = visionStatus(patch)
check('总模型数 = 6', before.total === 6, `total=${before.total}`)
check('已开图片数 = 2', before.withImage === 2, `withImage=${before.withImage}`)
check('识别两个 provider', before.providers.includes('mianfei') && before.providers.includes('claude'), before.providers.join(','))

// 2. 开启 vision
const enabledResult = enableVision(patch)
check('修改 4 个 model', enabledResult.modified === 4, `modified=${enabledResult.modified}`)
const afterEnable = visionStatus(patch)
check('开启后全部有 image', afterEnable.withImage === afterEnable.total, `${afterEnable.withImage}/${afterEnable.total}`)
check('不影响 llm-deepseek', (afterEnable.providers.length === 2))

// 3. 幂等：再开一次
const idempotent = enableVision(patch)
check('再开一次不重复修改', idempotent.modified === 0, `modified=${idempotent.modified}`)

// 4. 关闭 vision
const disabledResult = disableVision(patch)
check('关闭修改 6 个', disabledResult.modified === 6, `modified=${disabledResult.modified}`)
const afterDisable = visionStatus(patch)
check('关闭后 image 全移除', afterDisable.withImage === 0, `withImage=${afterDisable.withImage}`)
check('总模型数不变', afterDisable.total === 6)

// 5. 真实文件读写
const dir = mkdtempSync(join(tmpdir(), 'vision-'))
const fake = join(dir, 'cordis.patch.yml')
writeFileSync(fake, SAMPLE_YAML, 'utf8')
const filePatch = parseYaml(readFileSync(fake, 'utf8'))
enableVision(filePatch)
writeFileSync(fake, stringifyYaml(filePatch), 'utf8')
const verify = visionStatus(parseYaml(readFileSync(fake, 'utf8')))
check('文件写入后重新读取一致', verify.withImage === verify.total, `${verify.withImage}/${verify.total}`)
rmSync(dir, { recursive: true, force: true })

// 6. 不影响其它 patch 行
const fullPatch = parseYaml(SAMPLE_YAML)
enableVision(fullPatch)
check('llm-deepseek 不受影响', fullPatch.find((r) => r.id === 'llm-deepseek').config.models.length === 0)
check('agent-default-model 不受影响', fullPatch.find((r) => r.id === 'agent-default-model').config.provider === 'work')

console.log(`\n${passed}/${passed + failures.length} checks passed`)
if (failures.length > 0) {
  console.log(`failed: ${failures.join(', ')}`)
  process.exit(1)
}

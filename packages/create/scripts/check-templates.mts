import { execFile } from 'node:child_process'
import { readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'

import { listFeatures } from '../src/features.ts'
import { scaffold, templatesDir } from '../src/scaffold.ts'
import { generateSecrets } from '../src/secrets.ts'
import { DEFAULT_PORTS } from '../src/stack.ts'
import { backendImageFor, packageDir } from '../src/versions.ts'

const run = promisify(execFile)
const variantsDir = path.join(packageDir, '.variants')
const demoDir = path.join(packageDir, '..', 'next-integration')
const versions = { core: '0.0.0', next: '0.0.0', backend: '0.0.0' }
const features = listFeatures(path.join(templatesDir, 'features'))
const variants = [
  { name: 'base', features: [] },
  ...features.map((feature) => ({ name: feature.name, features: [feature] })),
]
const sharedWithDemo: Record<string, string[]> = {
  'service-worker': ['src/sw.ts', 'serwist.config.mts'],
}

function assertSameAsDemo(dir: string, files: string[]) {
  for (const file of files) {
    const variant = readFileSync(path.join(dir, file), 'utf8')
    const demo = readFileSync(path.join(demoDir, file), 'utf8')
    if (variant !== demo) {
      throw new Error(
        `${file} drifted between the template and packages/next-integration`,
      )
    }
  }
}

async function typecheck(name: string, dir: string) {
  try {
    await run('pnpm', ['exec', 'next', 'typegen', dir], { cwd: packageDir })
    await run(
      'pnpm',
      ['exec', 'tsc', '--noEmit', '-p', path.join(dir, 'tsconfig.json')],
      { cwd: packageDir },
    )
  } catch (error) {
    const { stdout = '', stderr = '' } = error as {
      stdout?: string
      stderr?: string
    }
    process.stderr.write(`${stdout}${stderr}`)
    throw new Error(`Template variant ${name} does not type-check`, {
      cause: error,
    })
  }
  console.log(`Template variant ${name} type-checks`)
}

rmSync(variantsDir, { recursive: true, force: true })
await Promise.all(
  variants.map((variant) => {
    const dir = path.join(variantsDir, variant.name)
    scaffold({
      dir,
      appName: 'template-check',
      oauthClientId: 'template-check-web',
      versions,
      secrets: generateSecrets(),
      backendImage: backendImageFor(versions),
      ports: DEFAULT_PORTS,
      features: variant.features,
      packageManager: 'pnpm',
    })
    assertSameAsDemo(dir, sharedWithDemo[variant.name] ?? [])
    return typecheck(variant.name, dir)
  }),
)

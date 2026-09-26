import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const ID_INTERPOLATION_PATTERN = '[sha512:contenthash:base64:6]'
const SOURCE_LOCALE = 'en'

const [langDir, compiledDir, extractGlob, ...ignoreGlobs] =
  process.argv.slice(2)

if (!langDir || !compiledDir || !extractGlob) {
  console.error(
    'usage: node intl-verify.mjs <langDir> <compiledDir> <extractGlob> [ignoreGlobs...]',
  )
  process.exit(2)
}

const formatjs = (args) =>
  execFileSync('formatjs', args, { stdio: ['ignore', 'inherit', 'inherit'] })

const readJson = (file) =>
  JSON.stringify(JSON.parse(readFileSync(file, 'utf8')))

const fail = (message) => {
  console.error(`intl-verify: ${message}`)
  process.exit(1)
}

const tmp = mkdtempSync(path.join(tmpdir(), 'intl-verify-'))

try {
  const sourceFile = path.join(langDir, `${SOURCE_LOCALE}.json`)
  const extracted = path.join(tmp, 'extracted.json')
  formatjs([
    'extract',
    extractGlob,
    ...ignoreGlobs.flatMap((glob) => ['--ignore', glob]),
    '--id-interpolation-pattern',
    ID_INTERPOLATION_PATTERN,
    '--out-file',
    extracted,
  ])
  if (readJson(extracted) !== readJson(sourceFile)) {
    fail(
      `${sourceFile} is out of date — run \`pnpm intl:extract\` (and translate new keys)`,
    )
  }

  const localeFiles = readdirSync(langDir).filter((file) =>
    file.endsWith('.json'),
  )
  formatjs([
    'verify',
    '--source-locale',
    SOURCE_LOCALE,
    '--missing-keys',
    '--extra-keys',
    '--structural-equality',
    ...localeFiles.map((file) => path.join(langDir, file)),
  ])

  for (const file of localeFiles) {
    const compiled = path.join(tmp, `compiled-${file}`)
    formatjs([
      'compile',
      path.join(langDir, file),
      '--ast',
      '--out-file',
      compiled,
    ])
    const checkedIn = path.join(compiledDir, file)
    if (readJson(compiled) !== readJson(checkedIn)) {
      fail(`${checkedIn} is out of date — run \`pnpm intl:compile\``)
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

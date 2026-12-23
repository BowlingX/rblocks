import {
  isInteractive,
  messageOf,
  promptSecretTwice,
  promptText,
  reportError,
} from '@rblocks/cli-kit'
import path from 'node:path'

import type { AppAddress, CliInput } from './args.ts'
import type { Feature } from './features.ts'

import { addFeatures } from './add-command.ts'
import {
  assertComplete,
  help,
  parseInput,
  passwordProblem,
  PROG,
} from './args.ts'
import { createSite } from './create-site.ts'
import {
  listFeatures,
  missingFeatureInputs,
  resolveFeatures,
} from './features.ts'
import { needsAdminEmail, resolveOptions } from './options.ts'
import { pickPorts } from './ports.ts'
import { appNameFrom, defaultClientId } from './project.ts'
import {
  promptAdminEmail,
  promptFeatureInputs,
  promptFeatures,
} from './prompts.ts'
import { report } from './report.ts'
import { runCommand } from './run.ts'
import { unfinishedSetup } from './setup.ts'
import { plannedSteps } from './steps.ts'
import { summaryLines } from './summary.ts'
import { templatesDir } from './templates.ts'
import { ownVersion } from './versions.ts'

const log = (line: string) => console.log(line)

async function promptEmail(input: CliInput, features: Feature[]) {
  const label = input.skipDocker ? 'Production admin email' : 'Admin email'
  return input.adminEmail || !needsAdminEmail(input, features)
    ? input.adminEmail
    : await promptAdminEmail(label)
}

async function promptPassword({ adminPassword, skipDocker }: CliInput) {
  return skipDocker
    ? adminPassword
    : (adminPassword ??
        (await promptSecretTwice('Admin password', passwordProblem)))
}

const settledIn = (dir: string) => unfinishedSetup(path.resolve(dir))?.choices

async function promptChoices(
  input: CliInput,
  dir: string,
  available: Feature[],
) {
  const oauthClientId =
    input.oauthClientId ??
    (await promptText('OAuth client id', defaultClientId(appNameFrom(dir))))
  const chosen =
    input.with.length > 0 ? input.with : await promptFeatures(available)
  return { oauthClientId, with: chosen }
}

async function promptMissing(
  input: CliInput,
  available: Feature[],
): Promise<CliInput> {
  const dir = input.dir ?? (await promptText('Project directory', 'my-site'))
  const settled = settledIn(dir)
  if (settled) log(`Continuing the setup in ${dir}`)
  const choices = settled ?? (await promptChoices(input, dir, available))
  const answered = { ...input, dir, ...choices }
  const features = resolveFeatures(answered.with, available)
  return {
    ...answered,
    adminEmail: await promptEmail(answered, features),
    adminPassword: await promptPassword(answered),
    input: await promptFeatureInputs(features, answered.input),
  }
}

function complete(input: CliInput, available: Feature[]) {
  if (input.noInteraction || !isInteractive()) {
    const answered = { ...input, ...settledIn(input.dir ?? '') }
    const features = resolveFeatures(answered.with, available)
    assertComplete(
      input,
      needsAdminEmail(answered, features),
      missingFeatureInputs(features, answered.input),
    )
    return Promise.resolve(answered)
  }
  return promptMissing(input, available)
}

async function create(input: CliInput, available: Feature[]) {
  const options = resolveOptions(await complete(input, available), available)
  report({ type: 'plan', steps: plannedSteps(options) })
  const site = await createSite(options, {
    run: runCommand,
    log,
    onStep: (id, state) => report({ type: 'step', id, state }),
    pickPorts,
    unfinished: unfinishedSetup(options.dir),
  })
  report({
    type: 'created',
    site: {
      dir: site.dir,
      email: site.admin?.email,
      nextSteps: site.features.flatMap(({ nextSteps }) => nextSteps),
    },
  })
  log(summaryLines(site).join('\n'))
}

async function followApp(address: AppAddress, available: Feature[]) {
  const { runAppMode } = await import('./app/index.ts')
  await runAppMode({ address, cli: cliFile, available })
}

function main(argv: string[], available: Feature[]) {
  const input = parseInput(argv)
  if (input.help) return log(help)
  if (input.version) return log(ownVersion())
  if (input.app) return followApp(input.app, available)
  return create(input, available)
}

const [cliFile = '', ...argv] = process.argv.slice(1)
const adds = argv[0] === 'add'

try {
  const available = listFeatures(path.join(templatesDir, 'features'))
  if (adds) {
    const context = { cwd: process.cwd(), available, run: runCommand, log }
    await addFeatures(argv.slice(1), context)
  } else {
    await main(argv, available)
  }
} catch (error) {
  const { cause = error } = error as Error
  report({ type: 'failed', message: messageOf(cause) })
  process.exit(reportError(error, `${adds ? `${PROG} add` : PROG} --help`))
}

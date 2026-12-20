import {
  isInteractive,
  messageOf,
  missingFlagsError,
  UsageError,
} from '@rblocks/cli-kit'

import type { AddInput } from './args.ts'
import type { Feature } from './features.ts'
import type { Project } from './project.ts'
import type { Runner } from './run.ts'

import { applyPlan, missingSecrets, planFeatures, planLines } from './add.ts'
import { addHelp, ADMIN_EMAIL_FLAG, parseAddInput, PROG } from './args.ts'
import {
  missingFeatureInputs,
  resolveFeatures,
  resolveInputs,
} from './features.ts'
import { installDependencies } from './package-manager.ts'
import { readProject } from './project.ts'
import { promptAdminEmail, promptFeatureInputs } from './prompts.ts'
import { namesAdmin } from './secrets.ts'
import { featureSteps } from './summary.ts'

interface AddContext {
  cwd: string
  available: Feature[]
  run: Runner
  log: (line: string) => void
}

const needsAdmin = ({ dir }: Project, features: Feature[]) =>
  missingSecrets(dir, features).some((secrets) => namesAdmin(secrets))

async function completed(
  input: AddInput,
  project: Project,
  features: Feature[],
): Promise<AddInput> {
  const asksAdmin = !input.adminEmail && needsAdmin(project, features)
  if (input.noInteraction || !isInteractive()) {
    const missing = [
      ...(asksAdmin ? [ADMIN_EMAIL_FLAG] : []),
      ...missingFeatureInputs(features, input.input),
    ]
    if (missing.length > 0) throw missingFlagsError(missing)
    return input
  }
  return {
    ...input,
    ...(asksAdmin && {
      adminEmail: await promptAdminEmail('Production admin email'),
    }),
    input: await promptFeatureInputs(features, input.input),
  }
}

function chosenFeatures(names: string[], available: Feature[]) {
  if (names.length > 0) return resolveFeatures(names, available)
  throw new UsageError(
    `Name at least one feature: ${available.map(({ name }) => name).join(', ')}`,
    `${PROG} add --help`,
  )
}

function updateDependencies(
  project: Project,
  skipInstall: boolean,
  context: AddContext,
) {
  const command = `${project.packageManager} install`
  if (skipInstall) {
    context.log(`Run "${command}" to update the lockfile.`)
    return
  }
  try {
    installDependencies(project, context)
  } catch (error) {
    throw new Error(
      `${messageOf(error)}\nThe files are in place, but the lockfile is not up to date: fix the cause and run "${command}".`,
      { cause: error },
    )
  }
}

async function add(parsed: AddInput, context: AddContext) {
  const { available, log } = context
  const features = chosenFeatures(parsed.features, available)
  const project = readProject(context.cwd, parsed)
  const input = await completed(parsed, project, features)
  const plan = planFeatures({
    project,
    requested: input.features,
    features,
    available,
    inputs: resolveInputs(features, input.input),
    adminEmail: input.adminEmail,
  })
  applyPlan(project.dir, plan)
  for (const line of planLines(plan)) log(line)
  if (plan.writes.length === 0) {
    log(`Nothing to add: the files of ${input.features.join(', ')} are there.`)
    return
  }
  try {
    if (plan.writes.some(({ file }) => file === 'package.json')) {
      updateDependencies(project, input.skipInstall, context)
    }
  } finally {
    log('\nReview the changes with "git diff" and commit them.\n')
    for (const line of featureSteps(features)) log(line)
  }
}

export async function addFeatures(argv: string[], context: AddContext) {
  const input = parseAddInput(argv)
  if (input.help) {
    context.log(
      addHelp(context.available.map(({ name, label }) => [name, label])),
    )
    return
  }
  await add(input, context)
}

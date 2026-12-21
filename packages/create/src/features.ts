import { missingFlagsError, oneOfError, UsageError } from '@rblocks/cli-kit'
import { cpSync, existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import * as z from 'zod'

import { envName } from './args.ts'
import { readJson, Strings } from './manifest.ts'
import { SECRET_KINDS } from './secrets.ts'

const FeatureInput = z
  .object({
    name: z.string().regex(/^[A-Z][A-Z0-9_]*$/u),
    label: z.string().min(1),
    example: z.string().optional(),
    default: z.string().optional(),
    choices: z.array(z.string().min(1)).optional(),
    pattern: z.string().optional(),
  })
  .refine((input) => input.choices ?? input.pattern, {
    message: 'An input needs choices or a pattern',
  })

export type FeatureInput = z.infer<typeof FeatureInput>

const SITE_NEEDS = [
  'cdn-settings',
  'health-route',
  'standalone-output',
  'watermarks',
] as const

export type SiteNeed = (typeof SITE_NEEDS)[number]

const FeatureManifest = z.object({
  name: z.string().min(1),
  label: z.string().min(1),
  kind: z.enum(['addon', 'hosting', 'layer']).default('addon'),
  requires: z.array(z.string().min(1)).default([]),
  needs: z.array(z.enum(SITE_NEEDS)).default([]),
  packageJson: z.record(z.string(), Strings).default({}),
  pnpmWorkspace: z.record(z.string(), z.unknown()).default({}),
  gitignore: z.array(z.string()).default([]),
  env: Strings.default({}),
  inputs: z.array(FeatureInput).default([]),
  secrets: z
    .object({
      file: z.string().min(1),
      template: z.string().min(1),
      values: z.record(z.string(), z.enum(SECRET_KINDS)),
    })
    .optional(),
  nextSteps: z.array(z.string()).default([]),
  readme: z.string().optional(),
})

type Manifest = z.infer<typeof FeatureManifest>

export interface Feature extends Omit<Manifest, 'readme'> {
  dir: string
  readme: string
}

function readFeature(dir: string): Feature {
  const { readme, secrets, ...manifest } = readJson(
    path.join(dir, 'feature.json'),
    FeatureManifest,
  )
  const read = (file: string) => readFileSync(path.join(dir, file), 'utf8')
  return {
    ...manifest,
    dir,
    readme: readme ? read(readme) : '',
    ...(secrets && {
      secrets: { ...secrets, template: read(secrets.template) },
    }),
  }
}

export function listFeatures(featuresDir: string): Feature[] {
  if (!existsSync(featuresDir)) return []
  return readdirSync(featuresDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => readFeature(path.join(featuresDir, entry.name)))
    .toSorted((a, b) => a.name.localeCompare(b.name))
}

function withRequired(feature: Feature, available: Feature[]): Feature[] {
  const required = available.filter(({ name }) =>
    feature.requires.includes(name),
  )
  return [...required.flatMap((each) => withRequired(each, available)), feature]
}

export function resolveFeatures(names: string[], available: Feature[]) {
  const availableNames = new Set(available.map((feature) => feature.name))
  const requested = new Set(names)
  const unknown = requested.difference(availableNames)
  if (unknown.size > 0) {
    throw new UsageError(
      `Unknown feature(s): ${[...unknown].join(', ')}. Available: ${available.map((feature) => feature.name).join(', ') || 'none'}`,
    )
  }
  const chosen = available.filter((feature) => requested.has(feature.name))
  return [
    ...new Set(chosen.flatMap((feature) => withRequired(feature, available))),
  ]
}

const HOST_LATER = 'later'

export const hostingInput = (hosting: Feature[]): FeatureInput => ({
  name: 'HOSTING',
  label: 'Where will you host it?',
  choices: [...hosting.map((feature) => feature.name), HOST_LATER],
  default: HOST_LATER,
})

export function copyFeatureFiles(feature: Feature, dir: string) {
  const files = path.join(feature.dir, 'files')
  if (existsSync(files)) cpSync(files, dir, { recursive: true })
}

export const inputsOf = (features: Feature[]) =>
  features.flatMap((feature) => feature.inputs)

export function inputProblem(input: FeatureInput, value: string) {
  if (input.choices) {
    return input.choices.includes(value)
      ? null
      : oneOfError(input.name, input.choices).message
  }
  return new RegExp(`^(?:${input.pattern})$`, 'u').test(value)
    ? null
    : `${input.name} must look like ${input.example ?? input.pattern}`
}

/** The inputs given by `--input` or `RBLOCKS_<NAME>`, validated against the chosen features. */
export function givenInputs(
  features: Feature[],
  given: Record<string, string>,
  env: NodeJS.ProcessEnv = process.env,
) {
  const declared = new Map(
    inputsOf(features).map((input) => [input.name, input]),
  )
  const unknown = Object.keys(given).filter((name) => !declared.has(name))
  if (unknown.length > 0) {
    throw new UsageError(
      `Unknown input(s): ${unknown.join(', ')}. The chosen features take ${[...declared.keys()].join(', ') || 'no inputs'}`,
    )
  }
  const values: Record<string, string> = {}
  for (const input of declared.values()) {
    const value = given[input.name] ?? env[envName(input.name)]
    if (value === undefined) continue
    const problem = inputProblem(input, value)
    if (problem) throw new UsageError(problem)
    values[input.name] = value
  }
  return values
}

function missingOf(features: Feature[], values: Record<string, string>) {
  return inputsOf(features)
    .filter((input) => !(input.name in values) && input.default === undefined)
    .map(
      (input) =>
        `--input ${input.name}=<${input.example ?? 'value'}> (or ${envName(input.name)})`,
    )
}

/** The inputs without a value or a default, as usage hints. */
export function missingFeatureInputs(
  features: Feature[],
  given: Record<string, string>,
  env: NodeJS.ProcessEnv = process.env,
) {
  return missingOf(features, givenInputs(features, given, env))
}

export function resolveInputs(
  features: Feature[],
  given: Record<string, string>,
  env: NodeJS.ProcessEnv = process.env,
) {
  const values = givenInputs(features, given, env)
  const missing = missingOf(features, values)
  if (missing.length > 0) throw missingFlagsError(missing)
  return {
    ...Object.fromEntries(
      inputsOf(features).flatMap((input) =>
        input.default === undefined ? [] : [[input.name, input.default]],
      ),
    ),
    ...values,
  }
}

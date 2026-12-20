import { promptText, promptYesNo } from '@rblocks/cli-kit'

import type { Feature, FeatureInput } from './features.ts'

import { emailProblem } from './args.ts'
import {
  givenInputs,
  hostingInput,
  inputProblem,
  inputsOf,
} from './features.ts'

const log = (line: string) => console.log(line)

async function promptValid(
  label: string,
  defaultValue: string | undefined,
  problemOf: (value: string) => string | null,
): Promise<string> {
  const value = await promptText(label, defaultValue)
  const problem = problemOf(value)
  if (!problem) return value
  log(problem)
  return promptValid(label, defaultValue, problemOf)
}

export const promptAdminEmail = (label: string) =>
  promptValid(label, 'admin@example.com', emailProblem)

async function promptAddons(
  addons: Feature[],
  chosen: string[] = [],
): Promise<string[]> {
  const [feature, ...rest] = addons
  if (!feature) return chosen
  const wanted = await promptYesNo(`Add ${feature.label}?`)
  return promptAddons(rest, wanted ? [...chosen, feature.name] : chosen)
}

function inputLabel(input: FeatureInput) {
  if (input.choices) return `${input.label} (${input.choices.join(', ')})`
  return input.example ? `${input.label}, e.g. ${input.example}` : input.label
}

const promptInput = (input: FeatureInput) =>
  promptValid(inputLabel(input), input.default, (value) =>
    inputProblem(input, value),
  )

async function promptHosting(hosting: Feature[]) {
  for (const { name, label } of hosting) log(`  ${name}: ${label}`)
  const choice = await promptInput(hostingInput(hosting))
  return hosting.filter(({ name }) => name === choice).map(({ name }) => name)
}

export async function promptFeatures(available: Feature[]) {
  const ofKind = (kind: Feature['kind']) =>
    available.filter((feature) => feature.kind === kind)
  const addons = await promptAddons(ofKind('addon'))
  return [...addons, ...(await promptHosting(ofKind('hosting')))]
}

async function promptInputs(
  pending: FeatureInput[],
  values: Record<string, string>,
): Promise<Record<string, string>> {
  const [input, ...rest] = pending
  if (!input) return values
  return promptInputs(rest, {
    ...values,
    [input.name]: await promptInput(input),
  })
}

export function promptFeatureInputs(
  features: Feature[],
  inputs: Record<string, string>,
) {
  const given = givenInputs(features, inputs)
  const pending = inputsOf(features).filter((each) => !(each.name in given))
  return promptInputs(pending, given)
}

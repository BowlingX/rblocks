import type { LookupOption } from '@rblocks/core/schema'

import { isDescriptorInScope } from '@rblocks/core/cms/external-data'
import { lookupValueKey } from '@rblocks/core/cms/lookups'
import { get } from 'es-toolkit/compat'

import type {
  FieldConstraints,
  LookupFieldConstraint,
} from '#registry/field-constraints.js'

import type { LookupResolutions } from './lookup-values.js'

import { entriesOf, propsFrom } from './reference-targets.js'
import { fieldTargets } from './value-paths.js'

export function lookupTargets(
  bag: Record<string, unknown>,
  descriptor: Pick<FieldConstraints, 'lookups'> | undefined,
) {
  return Object.entries(bag).flatMap(([path, value]) =>
    fieldTargets(descriptor?.lookups ?? [], path, value),
  )
}

/** A write that leaves out a discriminator keeps every branch possible. */
function inWrittenBranch(
  props: Record<string, unknown>,
  { path, scope }: LookupFieldConstraint,
) {
  const absent =
    scope &&
    'discriminatorPath' in scope &&
    get(props, scope.discriminatorPath) === undefined
  if (absent) return true
  return isDescriptorInScope(props, { path: path.split('.'), scope })
}

function valueProblem(
  value: unknown,
  lookups: string[],
  resolutions: LookupResolutions,
) {
  const key = lookupValueKey(value)
  const found: LookupOption[] = []
  const failures: string[] = []
  for (const lookup of lookups) {
    const resolution = resolutions.get(lookup)
    if (typeof resolution === 'string') {
      failures.push(
        `lookup "${lookup}" could not check the written values: ${resolution}`,
      )
    } else {
      const option = resolution?.get(key)
      if (option) found.push(option)
    }
  }
  const shown = JSON.stringify(value)
  const names = lookups.map((lookup) => `"${lookup}"`).join(' or ')
  if (found.length === 0 && failures.length > 0) return failures.join('; ')
  if (found.length === 0) {
    return `${shown} is not a known ${names} value; search_lookup {"lookup":"${lookups[0]}"} lists valid values, write an option \`value\` exactly as returned`
  }
  if (found.every((option) => option.selectable === false)) {
    return `${shown} only groups other ${names} options and cannot be picked; choose one of its children (search_lookup lists them with \`parent\`)`
  }
  return null
}

/** A path holding several lookups (a union of them) accepts a value any of them knows. */
export function lookupProblems(
  bag: Record<string, unknown>,
  descriptor: Pick<FieldConstraints, 'lookups'> | undefined,
  resolutions: LookupResolutions,
) {
  const props = propsFrom(bag)
  const targets = lookupTargets(bag, descriptor).filter((target) =>
    inWrittenBranch(props, target.constraint),
  )
  return [...Map.groupBy(targets, (target) => target.path).values()].flatMap(
    (group) => {
      const lookups = group.map((target) => target.constraint.lookup)
      return entriesOf(group[0]!.value)
        .filter((value) => value != null)
        .flatMap((value) => {
          const problem = valueProblem(value, lookups, resolutions)
          return problem ? [`"${group[0]!.path}": ${problem}`] : []
        })
    },
  )
}

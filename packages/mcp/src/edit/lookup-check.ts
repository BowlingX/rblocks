import type { LookupOption } from '@rblocks/core/schema'

import { lookupValueKey } from '@rblocks/core/cms/lookups'

import type { FieldConstraints } from '#registry/field-constraints.js'

import type { LookupResolutions } from './lookup-values.js'

import { entriesOf } from './reference-targets.js'
import { branchTargets, fieldTargets } from './value-paths.js'

/** With `props`, only the lookups in the union branch they take. */
export function lookupTargets(
  bag: Record<string, unknown>,
  descriptor: Pick<FieldConstraints, 'lookups'> | undefined,
  props?: Record<string, unknown>,
) {
  const lookups = descriptor?.lookups ?? []
  return Object.entries(bag).flatMap(([path, value]) =>
    props
      ? branchTargets(lookups, path, value, props)
      : fieldTargets(lookups, path, value),
  )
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
  props: Record<string, unknown>,
) {
  const targets = lookupTargets(bag, descriptor, props)
  return [...Map.groupBy(targets, (target) => target.path)].flatMap(
    ([path, group]) => {
      const lookups = [...new Set(group.map((t) => t.constraint.lookup))]
      const values = new Map(
        group
          .flatMap((target) => entriesOf(target.value))
          .filter((value) => value != null)
          .map((value) => [lookupValueKey(value), value]),
      )
      return [...values.values()].flatMap((value) => {
        const problem = valueProblem(value, lookups, resolutions)
        return problem ? [`"${path}": ${problem}`] : []
      })
    },
  )
}

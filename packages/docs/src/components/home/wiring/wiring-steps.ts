import { clamp } from '@rblocks/core/internal/ui/canvas/geometry.js'

import type { heroSchema } from './hero-snippet'

/** After how many screens each field of the schema is written. */
export const FIELD_STARTS = {
  title: 0.1,
  subtitle: 0.45,
  background: 0.8,
} as const satisfies Record<keyof typeof heroSchema.props.shape, number>

type HeroField = keyof typeof FIELD_STARTS

export const heroFields = Object.keys(FIELD_STARTS) as HeroField[]

export const heroParts = [...heroFields, 'actions'] as const

/** A field or the slot of the hero. */
export type HeroPart = (typeof heroParts)[number]

/** After how many screens the parts that follow the fields begin. */
export const SLOTS = 1.15
export const TYPES = 1.4
export const COMPONENT = 2
export const FLIP = 2.5
export const CONNECT = 2.95
export const WIDEN = 3.35
export const COMPLETE = 3.85
export const WIRING_END = 4.05

/** How many screens after its line starts the form shows a field. */
export const FIELD_SHOWN = 0.08

const LINE_STAGGER = 0.04

const PART_LINE = /^ {4}(\w+):/u

export function isHeroField(name: string | undefined): name is HeroField {
  return name !== undefined && name in FIELD_STARTS
}

/** 0 to 1 while `position` moves from `start` over `duration`. */
export function progress(position: number, start: number, duration: number) {
  return clamp((position - start) / duration, 0, 1)
}

/** With reduced motion each part shows its finished state at once. */
export function settledPosition(position: number) {
  return (
    [TYPES, COMPONENT, FLIP].find((start) => position < start) ?? WIRING_END
  )
}

/** After how many screens each line of the snippet is written; null for those that are there from the start. */
export function lineStarts(lines: readonly string[]) {
  const partStart = (opening: string) =>
    lines.findIndex((line) => line.startsWith(opening)) - 1
  const slots = lines.indexOf('  slots: {')
  const slotsEnd = lines.indexOf('  },', slots)
  const types = partStart('type ')
  const component = partStart('export function ')

  return lines.map((line, index) => {
    if (index >= component)
      return COMPONENT + (index - component) * LINE_STAGGER
    if (index >= types) return TYPES
    if (index >= slots && index <= slotsEnd) return SLOTS
    const field = line.match(PART_LINE)?.[1]
    return isHeroField(field) ? FIELD_STARTS[field] : null
  })
}

/** The lines that define a part and those that render it. */
export function partLines(lines: readonly string[], part: HeroPart) {
  const rendered = isHeroField(part) ? `{${part}` : `{slots.${part}`
  return {
    schema: lines.findIndex((line) => line.match(PART_LINE)?.[1] === part),
    component: lines.findIndex(
      (line) => line.trimStart().startsWith('<') && line.includes(rendered),
    ),
  }
}

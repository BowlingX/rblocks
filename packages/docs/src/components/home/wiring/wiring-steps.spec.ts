import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  COMPONENT,
  FIELD_STARTS,
  FLIP,
  SLOTS,
  TYPES,
  WIRING_END,
  heroFields,
  heroParts,
  lineStarts,
  partLines,
  settledPosition,
} from './wiring-steps'

const snippet = readFileSync(
  join(import.meta.dirname, 'hero-snippet.tsx'),
  'utf8',
)
  .trimEnd()
  .split('\n')
  .filter((line) => !line.includes('^?'))

describe('the timeline of the hero snippet', () => {
  it('writes the fields one by one, then the slot, the types and the component', () => {
    const starts = lineStarts(snippet)
    const startOf = (text: string) =>
      starts[snippet.findIndex((line) => line.includes(text))]

    expect(startOf('defineComponent({')).toBeNull()
    for (const field of heroFields)
      expect(startOf(`    ${field}: `)).toBe(FIELD_STARTS[field])
    expect(starts.filter((start) => start === SLOTS)).toHaveLength(3)
    expect(startOf('    actions: ')).toBe(SLOTS)
    expect(startOf('type HeroProps')).toBe(TYPES)
    expect(startOf('export function Hero')).toBeGreaterThan(COMPONENT)
    expect(starts.at(-1)).toBeLessThan(FLIP)
  })

  it('finds the lines that define and render each part', () => {
    for (const part of heroParts) {
      const { schema, component } = partLines(snippet, part)
      expect(snippet[schema]).toContain(`${part}: `)
      expect(snippet[component]).toMatch(
        new RegExp(`^ +<.*\\{(slots\\.)?${part}\\b`, 'u'),
      )
    }
  })

  it('settles on the end of each part', () => {
    expect([0, TYPES, COMPONENT, FLIP].map(settledPosition)).toEqual([
      TYPES,
      COMPONENT,
      FLIP,
      WIRING_END,
    ])
  })
})

import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import type { ExternalFieldDescriptor } from '#schema'

import type {
  ExternalFieldEntry,
  NodeExternalData,
} from '../external-data/index.js'

import { mergeExternalData } from './external-data.js'

function field(path: string[], resolver: string): ExternalFieldDescriptor {
  return {
    path,
    resolver,
    inputSchema: z.object({}),
    refetch: 'initial',
  }
}

function resolvedEntry(input: unknown, data: unknown): ExternalFieldEntry {
  return {
    status: 'resolved',
    input,
    data,
    error: undefined,
    inputKey: JSON.stringify(input),
  }
}

const SINGLE_FIELD = field(['weather'], 'weather')
const WILDCARD_FIELD = field(['stats', '*', 'value'], 'stat')

describe('mergeExternalData', () => {
  it('returns the input untouched when there are no external fields', () => {
    const props = { title: 'hi', nested: { x: 1 } }
    const result = mergeExternalData(props)
    expect(result).toBe(props)
  })

  it('returns the input untouched when there are no entries and no existing values', () => {
    const props = { title: 'hi' }
    const result = mergeExternalData(props, undefined, [SINGLE_FIELD])
    expect(result).toBe(props)
  })

  it('writes a slot at a top-level path and clones only the root', () => {
    const props = {
      weather: { city: 'Berlin' },
      sibling: { keep: true },
    }
    const data: NodeExternalData = {
      weather: resolvedEntry(
        { city: 'Berlin' },
        { temperature: 10, condition: 'cloudy' },
      ),
    }

    const result = mergeExternalData(props, data, [SINGLE_FIELD])

    expect(result).not.toBe(props)
    expect(result['sibling']).toBe(props.sibling)
    expect(result['weather']).toEqual({
      input: { city: 'Berlin' },
      status: 'resolved',
      data: { temperature: 10, condition: 'cloudy' },
      error: undefined,
    })
  })

  it('only clones the spine to the modified leaf', () => {
    const props = {
      parent: {
        targeted: { city: 'A' },
        sibling: { keep: 'me' },
      },
      unrelated: { keep: 'me' },
    }
    const data: NodeExternalData = {
      'parent.targeted': resolvedEntry({ city: 'A' }, { ok: true }),
    }

    const result = mergeExternalData(props, data, [
      field(['parent', 'targeted'], 'r'),
    ])

    expect(result).not.toBe(props)
    expect(result['unrelated']).toBe(props.unrelated)

    const afterParent = result['parent'] as Record<string, unknown>
    expect(afterParent).not.toBe(props.parent)
    expect(afterParent['sibling']).toBe(props.parent.sibling)
    expect(afterParent['targeted']).toEqual({
      input: { city: 'A' },
      status: 'resolved',
      data: { ok: true },
      error: undefined,
    })
  })

  it('wraps every wildcard-matched leaf, regardless of entry presence', () => {
    const props = {
      stats: [
        { name: 'a', value: { city: 'A' } },
        { name: 'b', value: { city: 'B' } },
      ],
    }
    const data: NodeExternalData = {
      'stats.1.value': resolvedEntry({ city: 'B' }, { ok: true }),
    }

    const result = mergeExternalData(props, data, [WILDCARD_FIELD])
    const afterStats = result['stats'] as Array<Record<string, unknown>>

    expect((afterStats[0]!['value'] as Record<string, unknown>)['status']).toBe(
      'loading',
    )
    expect((afterStats[1]!['value'] as Record<string, unknown>)['status']).toBe(
      'resolved',
    )
  })

  it('falls back to a loading slot when the entry is missing but a value exists', () => {
    const props = { weather: { city: 'NYC' } }

    const result = mergeExternalData(props, undefined, [SINGLE_FIELD])

    expect(result['weather']).toEqual({
      input: { city: 'NYC' },
      status: 'loading',
      data: undefined,
      error: undefined,
    })
  })

  it('returns the same reference when no path matches anything', () => {
    const props = { other: 'unrelated' }
    const result = mergeExternalData(props, undefined, [SINGLE_FIELD])
    expect(result).toBe(props)
  })
})

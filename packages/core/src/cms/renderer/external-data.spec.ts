import { createElement } from 'react'

import { describe, expect, it } from 'vitest'
import * as z from 'zod'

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

function loadingEntry(input: unknown, data: unknown): ExternalFieldEntry {
  return { ...resolvedEntry(input, data), status: 'loading' }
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

  it('ignores an entry another union option produced at the same path', () => {
    const branch = (kind: string) => [
      { path: ['content'], key: 'kind', values: [kind] },
    ]
    const image = {
      ...field(['content', 'media'], 'images'),
      branches: branch('image'),
    }
    const video = {
      ...field(['content', 'media'], 'videos'),
      branches: branch('video'),
    }
    const props = { content: { kind: 'video', media: { id: 'x' } } }
    const data: NodeExternalData = {
      'content.media': {
        ...resolvedEntry({ id: 'x' }, 'image'),
        descriptor: image,
      },
    }

    const result = mergeExternalData(props, data, [image, video]) as {
      content: { media: { status: string } }
    }

    expect(result.content.media.status).toBe('loading')
  })

  it('leaves a value of a branch without the external field raw', () => {
    const image = {
      ...field(['content', 'media'], 'images'),
      branches: [{ path: ['content'], key: 'kind', values: ['image'] }],
    }
    const props = { content: { kind: 'video', media: 'clip.mp4' } }

    const result = mergeExternalData(props, undefined, [image]) as {
      content: { media: unknown }
    }

    expect(result.content.media).toBe('clip.mp4')
  })

  it('drops a stale resolved entry when the value is cleared to null', () => {
    const props = { weather: null }
    const data: NodeExternalData = {
      weather: resolvedEntry({ city: 'Berlin' }, { temperature: 10 }),
    }

    const result = mergeExternalData(props, data, [SINGLE_FIELD])

    expect(result['weather']).toBeNull()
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

  it('passes preliminary data through on a loading entry', () => {
    const props = { weather: { city: 'Berlin' } }
    const data: NodeExternalData = {
      weather: loadingEntry({ city: 'Berlin' }, { temperature: 8 }),
    }

    const result = mergeExternalData(props, data, [SINGLE_FIELD])

    expect(result['weather']).toEqual({
      input: { city: 'Berlin' },
      status: 'loading',
      data: { temperature: 8 },
      error: undefined,
    })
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

  it('passes rendered richtext React elements through without walking them', () => {
    const body = createElement('div', {}, 'rendered richtext')
    const entry = resolvedEntry({ city: 'Berlin' }, { temp: 21 })
    const props = {
      weather: { city: 'Berlin' },
      body,
      nested: { deep: body },
    }
    const result = mergeExternalData(props, { weather: entry }, [SINGLE_FIELD])
    expect(result['body']).toBe(body)
    expect((result['nested'] as { deep: unknown }).deep).toBe(body)
    expect(result['weather']).toMatchObject({ status: 'resolved' })
  })

  describe('previews', () => {
    const previews = {
      weather: (value: unknown, config: unknown) => ({
        forecast: `for-${(value as { city: string }).city}`,
        config,
      }),
    }

    it('renders preview data on the first pass, before any entry exists', () => {
      const props = { weather: { city: 'Berlin' } }

      const result = mergeExternalData(
        props,
        undefined,
        [SINGLE_FIELD],
        previews,
      )

      expect(result['weather']).toEqual({
        input: { city: 'Berlin' },
        status: 'loading',
        data: { forecast: 'for-Berlin', config: undefined },
        error: undefined,
      })
    })

    it('applies the descriptor select to the preview', () => {
      const props = { weather: { city: 'Berlin' } }
      const withSelect = {
        ...SINGLE_FIELD,
        select: (raw: unknown) => (raw as { forecast: string }).forecast,
      }

      const result = mergeExternalData(props, undefined, [withSelect], previews)

      expect((result['weather'] as { data: unknown }).data).toBe('for-Berlin')
    })

    it('prefers the new input’s preview over a stale entry after a swap', () => {
      const props = { weather: { city: 'Paris' } }
      const data: NodeExternalData = {
        weather: resolvedEntry({ city: 'Berlin' }, { temperature: 10 }),
      }

      const result = mergeExternalData(props, data, [SINGLE_FIELD], previews)

      expect(result['weather']).toMatchObject({
        status: 'loading',
        data: { forecast: 'for-Paris' },
      })
    })

    it('keeps a matching resolved entry over the preview', () => {
      const props = { weather: { city: 'Berlin' } }
      const data: NodeExternalData = {
        weather: resolvedEntry({ city: 'Berlin' }, { temperature: 10 }),
      }

      const result = mergeExternalData(props, data, [SINGLE_FIELD], previews)

      expect(result['weather']).toMatchObject({
        status: 'resolved',
        data: { temperature: 10 },
      })
    })

    it('keeps stale entry data for fields without a preview', () => {
      const props = { weather: { city: 'Paris' } }
      const data: NodeExternalData = {
        weather: resolvedEntry({ city: 'Berlin' }, { temperature: 10 }),
      }

      const result = mergeExternalData(props, data, [SINGLE_FIELD])

      expect(result['weather']).toMatchObject({
        status: 'resolved',
        data: { temperature: 10 },
      })
    })

    it('renders a data-less loading slot when the preview throws', () => {
      const props = { weather: { city: 'Berlin' } }
      const throwing = {
        weather: () => {
          throw new Error('preview boom')
        },
      }

      const result = mergeExternalData(
        props,
        undefined,
        [SINGLE_FIELD],
        throwing,
      )

      expect(result['weather']).toEqual({
        input: { city: 'Berlin' },
        status: 'loading',
        data: undefined,
        error: undefined,
      })
    })

    it('still yields no slot for a cleared value', () => {
      const props = { weather: null }
      const data: NodeExternalData = {
        weather: resolvedEntry({ city: 'Berlin' }, { temperature: 10 }),
      }

      const result = mergeExternalData(props, data, [SINGLE_FIELD], previews)

      expect(result['weather']).toBeNull()
    })
  })
})

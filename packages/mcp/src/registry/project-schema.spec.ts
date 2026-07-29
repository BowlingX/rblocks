import { asset, link } from '@rblocks/core/fields'
import { field } from '@rblocks/core/schema'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import type { McpSchemaRegistry } from './types.js'

import {
  projectComponentSchema,
  projectSchemaRegistry,
} from './project-schema.js'

const textSchema = {
  type: 'text',
  displayLabel: 'Text',
  props: z.object({ content: z.string() }),
  externalFields: [],
} as const

const registry: McpSchemaRegistry = {
  text: textSchema,
  section: {
    type: 'section',
    props: z.object({ title: z.string(), columns: z.number().optional() }),
    slots: {
      children: { label: 'Content', allowedTypes: [textSchema] },
      footer: {},
    },
    externalFields: [{ path: ['cta', 'href'] }],
  },
}

describe('projectSchemaRegistry', () => {
  it('projects every registry entry', () => {
    const components = projectSchemaRegistry(registry)
    expect(components.map((c) => c.type)).toEqual(['text', 'section'])
  })

  it('emits an input-mode JSON Schema for props', () => {
    const [text] = projectSchemaRegistry(registry)
    expect(text?.propsSchema).toMatchObject({
      type: 'object',
      properties: { content: { type: 'string' } },
      required: ['content'],
    })
  })

  it('keeps optional props out of required', () => {
    const section = projectSchemaRegistry(registry)[1]
    expect(section?.propsSchema['required']).toEqual(['title'])
  })

  it('projects slots with their allowed component types', () => {
    const section = projectSchemaRegistry(registry)[1]
    expect(section?.slots).toEqual([
      { name: 'children', label: 'Content', allowedTypes: ['text'] },
      { name: 'footer', allowedTypes: [] },
    ])
  })

  it('flattens external field paths', () => {
    const section = projectSchemaRegistry(registry)[1]
    expect(section?.externalFields).toEqual(['cta.href'])
  })

  it('omits displayLabel when the schema has none', () => {
    const section = projectSchemaRegistry(registry)[1]
    expect(section).not.toHaveProperty('displayLabel')
  })

  it('produces a JSON-serializable result', () => {
    expect(() => JSON.stringify(projectSchemaRegistry(registry))).not.toThrow()
  })

  it('projects differently-restricted reference fields onto shared stubs', () => {
    const media = projectComponentSchema('media', {
      type: 'media',
      props: z.object({
        poster: asset({ accept: ['image'] }),
        clip: asset({ accept: ['video'] }),
        body: field.richtext({ assets: {} }),
        target: link(),
        related: link({ multiple: true }),
      }),
      externalFields: [],
    })

    expect(media.propsSchema).toMatchSnapshot()
    expect(media.references).toEqual([
      { path: 'poster', kind: 'asset', multiple: false },
      { path: 'clip', kind: 'asset', multiple: false },
      { path: 'target', kind: 'link', multiple: false },
      { path: 'related', kind: 'link', multiple: true },
    ])
  })

  it('omits both default fields when the schema declares neither', () => {
    const section = projectSchemaRegistry(registry)[1]
    expect(section).not.toHaveProperty('defaultProps')
    expect(section).not.toHaveProperty('defaultSlots')
  })
})

describe('defaults projection', () => {
  it('reports the props a creating op inherits', () => {
    const components = projectSchemaRegistry({
      badge: {
        type: 'badge',
        props: z.object({ tone: z.string() }),
        externalFields: [],
        defaultValues: () => ({ tone: 'muted' }),
      },
    })
    expect(components[0]?.defaultProps).toEqual({ tone: 'muted' })
  })

  it('reports the child types a slot is seeded with', () => {
    // Without this a caller cannot tell a seeded slot from an empty one, and
    // appending duplicates content it never saw.
    const components = projectSchemaRegistry({
      carousel: {
        type: 'carousel',
        props: z.object({}),
        slots: { slides: {}, footer: {} },
        externalFields: [],
        defaultSlots: {
          slides: [{ type: 'slide' }, { type: 'slide' }],
          footer: [],
        },
      },
    })
    expect(components[0]?.defaultSlots).toEqual({ slides: ['slide', 'slide'] })
  })

  it('survives a defaultValues provider that throws', () => {
    // Project code runs at description time; a broken provider must not take
    // the whole component listing down with it.
    const components = projectSchemaRegistry({
      broken: {
        type: 'broken',
        props: z.object({}),
        externalFields: [],
        defaultValues: () => {
          throw new Error('boom')
        },
      },
    })
    expect(components[0]?.type).toBe('broken')
    expect(components[0]).not.toHaveProperty('defaultProps')
  })

  it('ignores a defaultValues provider that returns a non-object', () => {
    const components = projectSchemaRegistry({
      odd: {
        type: 'odd',
        props: z.object({}),
        externalFields: [],
        defaultValues: () => 42,
      },
    })
    expect(components[0]).not.toHaveProperty('defaultProps')
  })
})

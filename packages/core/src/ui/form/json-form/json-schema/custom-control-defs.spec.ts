import type { RJSFSchema } from '@rjsf/utils'

import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { asset } from '#fields'
import { field } from '#schema'
import { registerCmsMeta } from '#schema/registry.js'

import { discriminatorValues } from './discriminated-union.js'
import { createFormSchemaProps } from './index.js'

function assetSchema(shape: Record<string, z.ZodType>) {
  const { jsonSchema, uiSchema } = createFormSchemaProps(
    field.object(shape as never),
  )
  const defs = jsonSchema.$defs as Record<string, RJSFSchema> | undefined
  return { def: defs?.['AssetReference'], jsonSchema, uiSchema }
}

// A control whose value is a union, sharing one `$defs` entry between a single
// and a list field — the shape that had the transform rewrite it in place.
const controlledUnion = registerCmsMeta(
  z
    .discriminatedUnion('kind', [
      z.object({ kind: z.literal('a'), a: z.string() }),
      z.object({ kind: z.literal('b'), b: z.string() }),
    ])
    .meta({ id: 'ControlledUnion' }),
  { control: { name: 'test:control', options: {} } } as never,
) as unknown as z.ZodType

function unionDef(shape: Record<string, z.ZodType>) {
  const { jsonSchema } = createFormSchemaProps(field.object(shape as never))
  const defs = jsonSchema.$defs as Record<string, RJSFSchema> | undefined
  return defs?.['ControlledUnion']
}

describe('custom-control fields', () => {
  it.each([
    [
      'list first',
      () => ({ many: z.array(controlledUnion), one: controlledUnion }),
    ],
    [
      'single first',
      () => ({ one: controlledUnion, many: z.array(controlledUnion) }),
    ],
    [
      'two lists',
      () => ({ a: z.array(controlledUnion), b: z.array(controlledUnion) }),
    ],
  ])('leaves a control-owned union definition intact (%s)', (_label, build) => {
    const def = unionDef(build())

    expect(def?.oneOf).toBeDefined()
    expect(def).not.toHaveProperty('dependencies')
    expect(def).not.toHaveProperty('properties')
  })

  it('keeps both asset paths pointing at the shared definition', () => {
    const { jsonSchema } = assetSchema({
      poster: asset(),
      gallery: asset({ multiple: true }),
    })
    const properties = jsonSchema.properties as Record<string, RJSFSchema>
    const poster = properties['poster']?.anyOf as RJSFSchema[]

    expect(poster[0]?.$ref).toBe('#/$defs/AssetReference')
    expect((properties['gallery']!.items as RJSFSchema).$ref).toBe(
      '#/$defs/AssetReference',
    )
  })

  it('hands both asset fields to their custom control widget', () => {
    const { uiSchema } = assetSchema({
      poster: asset(),
      gallery: asset({ multiple: true }),
    })

    expect(uiSchema['poster']?.['ui:widget']).toBe('CustomControlWidget')
    expect(uiSchema['gallery']?.['ui:widget']).toBe('CustomControlWidget')
  })

  it('still rewrites a discriminated union that has no custom control', () => {
    const { jsonSchema } = createFormSchemaProps(
      field.object({
        content: field.discriminatedUnion('kind', [
          z.object({ kind: z.literal('text'), body: field.string({}) }),
          z.object({ kind: z.literal('image'), src: field.string({}) }),
        ]),
      }),
    )
    const content = (jsonSchema.properties as Record<string, RJSFSchema>)[
      'content'
    ]

    expect(content).toHaveProperty('dependencies')
    expect(content).not.toHaveProperty('oneOf')
  })

  // Reading only the first value drops the rest and misaligns `ui:enumNames`.
  it('emits every discriminator value a branch matches', () => {
    const { jsonSchema, uiSchema } = createFormSchemaProps(
      field.object({
        content: field.discriminatedUnion(
          'kind',
          [
            z.object({ kind: z.literal('text'), body: field.string({}) }),
            z.object({
              kind: z.literal(['image', 'video']),
              src: field.string({}),
            }),
          ],
          { optionLabels: { text: 'Text', image: 'Image', video: 'Video' } },
        ),
      }),
    )
    const content = (jsonSchema.properties as Record<string, RJSFSchema>)[
      'content'
    ]

    expect((content!.properties!['kind'] as RJSFSchema).enum).toEqual([
      'text',
      'image',
      'video',
    ])
    expect(uiSchema['content']?.['kind']?.['ui:enumNames']).toEqual([
      'Text',
      'Image',
      'Video',
    ])
  })
})

describe('discriminatorValues', () => {
  it('reads a literal, a multi-value literal and an enum alike', () => {
    const branch = (kind: z.ZodType) => z.object({ kind })

    expect(discriminatorValues(branch(z.literal('image')), 'kind')).toEqual([
      'image',
    ])
    expect(
      discriminatorValues(branch(z.literal(['video', 'other'])), 'kind'),
    ).toEqual(['video', 'other'])
    expect(
      discriminatorValues(branch(z.enum(['video', 'other'])), 'kind'),
    ).toEqual(['video', 'other'])
  })

  it('is empty for a branch with no such key', () => {
    expect(discriminatorValues(z.object({}), 'kind')).toEqual([])
  })
})

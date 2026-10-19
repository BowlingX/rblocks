import {
  ASSET_REFERENCE_SCHEMA_ID,
  ITEM_REFERENCE_SCHEMA_ID,
} from '@rblocks/core/fields'
import {
  PROSEMIRROR_DOC_SCHEMA_ID,
  PROSEMIRROR_NODE_SCHEMA_ID,
} from '@rblocks/core/schema'
import { expect, it } from 'vitest'

import { stubSchemaDefs } from './stub-defs.js'

interface JsonStub {
  type?: string
  description?: string
}

const assetBody = {
  type: 'object',
  properties: {
    $asset: { type: 'boolean', const: true },
    id: { type: 'string', pattern: '^[0-9a-f-]{36}$' },
  },
  required: ['$asset', 'id'],
}

function defsOf(schema: Record<string, unknown>) {
  return schema['$defs'] as Record<string, JsonStub>
}

it('leaves a schema without $defs untouched', () => {
  const schema = { type: 'object', properties: { a: { type: 'string' } } }
  expect(stubSchemaDefs(schema)).toBe(schema)
})

it('leaves definitions no id names untouched', () => {
  const schema = { type: 'object', $defs: { Other: assetBody } }
  expect(stubSchemaDefs(schema)).toBe(schema)
})

it('replaces a named definition body with a description', () => {
  const result = stubSchemaDefs({
    type: 'object',
    properties: { image: { $ref: '#/$defs/AssetReference' } },
    $defs: { [ASSET_REFERENCE_SCHEMA_ID]: assetBody },
  })
  const stub = defsOf(result)[ASSET_REFERENCE_SCHEMA_ID]

  expect(stub?.type).toBe('object')
  expect(stub).not.toHaveProperty('properties')
  expect(stub?.description).toContain('find_assets')
})

// The authored keys are the whole point of the stub staying partial: without
// them `AssetImageOptions` would sit in `$defs` with nothing pointing at it.
it('carries the authored keys over from the real body', () => {
  const result = stubSchemaDefs({
    type: 'object',
    properties: { image: { $ref: '#/$defs/AssetReference' } },
    $defs: {
      [ASSET_REFERENCE_SCHEMA_ID]: {
        type: 'object',
        properties: {
          $asset: { type: 'boolean', const: true },
          kind: { enum: ['image', 'video', 'other'] },
          alt: { type: 'string' },
          priority: { type: 'boolean' },
          image: { $ref: '#/$defs/AssetImageOptions' },
        },
      },
      AssetImageOptions: { type: 'object' },
    },
  })
  const stub = defsOf(result)[ASSET_REFERENCE_SCHEMA_ID] as {
    properties?: Record<string, unknown>
  }

  expect(Object.keys(stub.properties ?? {})).toEqual([
    'alt',
    'priority',
    'image',
  ])
  expect(stub.properties?.['image']).toEqual({
    $ref: '#/$defs/AssetImageOptions',
  })
  expect(stub.properties).not.toHaveProperty('$asset')
  expect(stub.properties).not.toHaveProperty('kind')
})

it('keeps every $ref to a stubbed definition resolvable', () => {
  const result = stubSchemaDefs({
    type: 'object',
    properties: { image: { $ref: '#/$defs/AssetReference' } },
    $defs: { [ASSET_REFERENCE_SCHEMA_ID]: assetBody },
  })

  expect((result['properties'] as Record<string, unknown>)['image']).toEqual({
    $ref: '#/$defs/AssetReference',
  })
  expect(Object.keys(defsOf(result))).toContain(ASSET_REFERENCE_SCHEMA_ID)
})

it('drops the recursive ProseMirror body and points at richText', () => {
  const result = stubSchemaDefs({
    type: 'object',
    $defs: {
      [PROSEMIRROR_DOC_SCHEMA_ID]: {
        type: 'object',
        properties: {
          content: { items: { $ref: '#/$defs/ProseMirrorNode' } },
        },
      },
      [PROSEMIRROR_NODE_SCHEMA_ID]: {
        type: 'object',
        properties: {
          content: { items: { $ref: '#/$defs/ProseMirrorNode' } },
        },
      },
    },
  })

  expect(defsOf(result)[PROSEMIRROR_DOC_SCHEMA_ID]?.description).toContain(
    'example',
  )
  expect(JSON.stringify(result)).not.toContain('"items"')
})

it('preserves definitions the emitter generated alongside the stubbed ones', () => {
  const result = stubSchemaDefs({
    type: 'object',
    $defs: {
      [ASSET_REFERENCE_SCHEMA_ID]: assetBody,
      __schema7: { type: 'string' },
    },
  })

  expect(defsOf(result)[ASSET_REFERENCE_SCHEMA_ID]?.description).toContain(
    'find_assets',
  )
  expect(defsOf(result)['__schema7']).toEqual({ type: 'string' })
})

it('stubs item reference definitions only when asked for items', () => {
  const id = `${ITEM_REFERENCE_SCHEMA_ID}_topics`
  const schema = { type: 'object', $defs: { [id]: assetBody } }
  expect(stubSchemaDefs(schema)).toBe(schema)
  expect(
    defsOf(stubSchemaDefs(schema, { items: true }))[id]?.description,
  ).toContain('find_collection_items')
})

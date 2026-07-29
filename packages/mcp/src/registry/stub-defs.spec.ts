import {
  ASSET_REFERENCE_SCHEMA_ID,
  LINK_REFERENCE_SCHEMA_ID,
} from '@rblocks/core/fields'
import { PROSEMIRROR_NODE_SCHEMA_ID } from '@rblocks/core/schema'
import { describe, expect, it } from 'vitest'

import { STUBBABLE_SCHEMA_IDS, stubSchemaDefs } from './stub-defs.js'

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

describe('stubSchemaDefs', () => {
  it('leaves a schema without $defs untouched', () => {
    const schema = { type: 'object', properties: { a: { type: 'string' } } }
    expect(stubSchemaDefs(schema, STUBBABLE_SCHEMA_IDS)).toBe(schema)
  })

  it('leaves definitions no id names untouched', () => {
    const schema = { type: 'object', $defs: { Other: assetBody } }
    expect(stubSchemaDefs(schema, STUBBABLE_SCHEMA_IDS)).toBe(schema)
  })

  it('stubs only the ids it is given', () => {
    const result = stubSchemaDefs(
      {
        type: 'object',
        $defs: {
          [ASSET_REFERENCE_SCHEMA_ID]: assetBody,
          [LINK_REFERENCE_SCHEMA_ID]: assetBody,
        },
      },
      [LINK_REFERENCE_SCHEMA_ID],
    )

    expect(defsOf(result)[ASSET_REFERENCE_SCHEMA_ID]).toEqual(assetBody)
    expect(defsOf(result)[LINK_REFERENCE_SCHEMA_ID]).not.toHaveProperty(
      'properties',
    )
  })

  it('replaces a named definition body with a description', () => {
    const result = stubSchemaDefs(
      {
        type: 'object',
        properties: { image: { $ref: '#/$defs/AssetReference' } },
        $defs: { [ASSET_REFERENCE_SCHEMA_ID]: assetBody },
      },
      STUBBABLE_SCHEMA_IDS,
    )
    const stub = defsOf(result)[ASSET_REFERENCE_SCHEMA_ID]

    expect(stub?.type).toBe('object')
    expect(stub).not.toHaveProperty('properties')
    expect(stub?.description).toContain('find_assets')
  })

  it('keeps every $ref to a stubbed definition resolvable', () => {
    const result = stubSchemaDefs(
      {
        type: 'object',
        properties: { image: { $ref: '#/$defs/AssetReference' } },
        $defs: { [ASSET_REFERENCE_SCHEMA_ID]: assetBody },
      },
      STUBBABLE_SCHEMA_IDS,
    )

    expect((result['properties'] as Record<string, unknown>)['image']).toEqual({
      $ref: '#/$defs/AssetReference',
    })
    expect(Object.keys(defsOf(result))).toContain(ASSET_REFERENCE_SCHEMA_ID)
  })

  it('drops the recursive ProseMirror body and points at richText', () => {
    const result = stubSchemaDefs(
      {
        type: 'object',
        $defs: {
          [PROSEMIRROR_NODE_SCHEMA_ID]: {
            type: 'object',
            properties: {
              content: { items: { $ref: '#/$defs/ProseMirrorNode' } },
            },
          },
        },
      },
      STUBBABLE_SCHEMA_IDS,
    )

    expect(defsOf(result)[PROSEMIRROR_NODE_SCHEMA_ID]?.description).toContain(
      'example',
    )
    expect(JSON.stringify(result)).not.toContain('"items"')
  })

  it('preserves definitions the emitter generated alongside the stubbed ones', () => {
    const result = stubSchemaDefs(
      {
        type: 'object',
        $defs: {
          [ASSET_REFERENCE_SCHEMA_ID]: assetBody,
          __schema7: { type: 'string' },
        },
      },
      STUBBABLE_SCHEMA_IDS,
    )

    expect(defsOf(result)[ASSET_REFERENCE_SCHEMA_ID]?.description).toContain(
      'find_assets',
    )
    expect(defsOf(result)['__schema7']).toEqual({ type: 'string' })
  })
})

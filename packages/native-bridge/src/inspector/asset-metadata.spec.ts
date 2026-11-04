import { expect, it } from 'vitest'
import * as z from 'zod'

import { labelOf } from '#render'

import {
  describeAssetMetadata,
  validateAssetMetadata,
} from './asset-metadata.js'

const english = { locale: 'en', resolve: () => null, label: labelOf }
const schema = z.object({
  credit: z.string().min(1),
  license: z.enum(['cc0', 'owned']).optional(),
})

it('describes the JSON and UI schema of the metadata', async () => {
  const form = await describeAssetMetadata(schema, english)
  expect(form?.jsonSchema).toMatchObject({
    type: 'object',
    properties: { credit: { type: 'string', minLength: 1 } },
  })
  expect(form?.uiSchema).toBeTypeOf('object')
})

it('has no form and no issues without a metadata schema', async () => {
  expect(await describeAssetMetadata(undefined, english)).toBeNull()
  expect(validateAssetMetadata(undefined, { credit: '' })).toEqual([])
})

it('reports the issues of the metadata at their paths', () => {
  expect(validateAssetMetadata(schema, { credit: '' })).toEqual([
    expect.objectContaining({ code: 'too_small', path: ['credit'] }),
  ])
  expect(validateAssetMetadata(schema, { credit: 'Jane' })).toEqual([])
})

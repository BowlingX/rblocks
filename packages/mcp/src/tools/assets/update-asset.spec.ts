import { GraphQLRequestError } from '@rblocks/core/cms'
import { ErrorCode } from '@rblocks/core/errors'
import { beforeEach, expect, it } from 'vitest'
import * as z from 'zod'

import {
  AssetEntryQuery,
  AssetMetadataQuery,
  UpdateAssetMetadataMutation,
} from '#graphql/operations.js'
import {
  answer,
  callTool,
  failure,
  recordingClient,
} from '#tools/__fixtures__/tool-harness.js'
import { RenameAssetNodeMutation } from '#tools/trees/operations.js'

import type { UpdateAssetInput } from './update-asset.js'

import { registerUpdateAssetTool } from './update-asset.js'

let client = recordingClient()

function updateAsset(
  args: UpdateAssetInput,
  metadataSchema?: z.ZodObject<z.ZodRawShape>,
) {
  return callTool(
    (server) => registerUpdateAssetTool(server, client.gql, metadataSchema),
    args,
  )
}

function existing(revision = 4, altText = 'Old alt') {
  return answer(AssetMetadataQuery, {
    assets: {
      nodes: [
        {
          rowId: 'a1',
          state: 'ready',
          altText,
          caption: 'Old caption',
          watermark: true,
          watermarkPosition: 'se',
          tags: ['hero', 'winter'],
          customMetadata: { credit: 'Ada', licence: 'CC0' },
          revision,
        },
      ],
    },
  })
}

const written = answer(UpdateAssetMetadataMutation, {
  updateAssetMetadata: {
    result: {
      rowId: 'a1',
      altText: 'New alt',
      caption: 'Old caption',
      watermark: true,
      watermarkPosition: 'se',
      tags: ['hero', 'winter'],
      customMetadata: { credit: 'Ada' },
    },
  },
})

const renamed = answer(RenameAssetNodeMutation, { renamed: null })

const entryOf = (assetId: string) =>
  answer(AssetEntryQuery, {
    assetTrees: { nodes: [{ __typename: 'AssetNode', assetId }] },
  })

function writtenVariables() {
  return client.lastCall().variables
}

beforeEach(() => {
  client = recordingClient()
})

// updateAssetMetadata replaces every column, so unnamed fields must survive.
it('keeps every other column when only alt text is set', async () => {
  client.queue(existing(), written)

  await updateAsset({ assetId: 'a1', altText: 'New alt' })

  expect(writtenVariables()).toMatchObject({
    altText: 'New alt',
    caption: 'Old caption',
    watermark: true,
    watermarkPosition: 'se',
    tags: ['hero', 'winter'],
    customMetadata: { credit: 'Ada', licence: 'CC0' },
  })
})

it('writes at the revision it read, and re-applies the patch once after a concurrent change', async () => {
  const conflict = failure(
    new GraphQLRequestError('GraphQL errors: changed', 200, [
      { message: 'changed', code: ErrorCode.AssetConflict },
    ]),
  )
  client.queue(existing(4), conflict, existing(5, 'Their alt'), written)

  await updateAsset({ assetId: 'a1', addTags: ['sale'] })

  expect(writtenVariables()).toMatchObject({
    revision: 5,
    altText: 'Their alt',
    tags: ['hero', 'winter', 'sale'],
  })
})

it('keeps alt text when only tags are added', async () => {
  client.queue(existing(), written)

  await updateAsset({ assetId: 'a1', addTags: ['sale'] })

  expect(writtenVariables()).toMatchObject({
    altText: 'Old alt',
    tags: ['hero', 'winter', 'sale'],
  })
})

it('removes named tags and de-duplicates the rest', async () => {
  client.queue(existing(), written)

  await updateAsset({
    assetId: 'a1',
    addTags: ['winter'],
    removeTags: ['hero'],
  })

  expect(writtenVariables()['tags']).toEqual(['winter'])
})

it('overwrites the whole list on replaceTags', async () => {
  client.queue(existing(), written)

  await updateAsset({ assetId: 'a1', replaceTags: [] })

  expect(writtenVariables()['tags']).toEqual([])
})

it('refuses replaceTags combined with an incremental change', async () => {
  client.queue(existing(), written)

  const result = await updateAsset({
    assetId: 'a1',
    replaceTags: ['x'],
    addTags: ['y'],
  })

  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toContain('replaceTags')
})

it('merges custom metadata by key and drops the ones set to null', async () => {
  client.queue(existing(), written)

  await updateAsset({
    assetId: 'a1',
    customMetadata: { licence: null, source: 'Unsplash' },
  })

  expect(writtenVariables()['customMetadata']).toEqual({
    credit: 'Ada',
    source: 'Unsplash',
  })
})

it('clears alt text when it is explicitly null', async () => {
  client.queue(existing(), written)

  await updateAsset({ assetId: 'a1', altText: null })

  expect(writtenVariables()['altText']).toBeNull()
})

it('renames the library entry, which is where the display name lives', async () => {
  client.queue(entryOf('a1'), existing(), renamed)

  const result = await updateAsset({
    assetId: 'a1',
    nodeRowId: 'n1',
    name: 'Hero shot',
  })

  expect(result.isError).toBeFalsy()
  expect(client.operationNames()).toEqual([
    'McpAssetEntry',
    'McpAssetMetadata',
    'McpRenameAssetNode',
  ])
})

it('refuses to rename an entry of another asset before writing anything', async () => {
  client.queue(entryOf('other'), existing())

  const result = await updateAsset({
    assetId: 'a1',
    nodeRowId: 'n1',
    name: 'Hero shot',
    altText: 'x',
  })

  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toContain('is not a library entry of asset')
  expect(client.operationNames()).toEqual(['McpAssetEntry', 'McpAssetMetadata'])
})

it('asks for the entry id when renaming without one', async () => {
  const result = await updateAsset({ assetId: 'a1', name: 'Hero shot' })

  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toContain('nodeRowId')
})

it('reports an asset that does not exist', async () => {
  client.queue(answer(AssetMetadataQuery, { assets: { nodes: [] } }))

  const result = await updateAsset({ assetId: 'nope', altText: 'x' })

  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toContain('assetId')
})

// `owner` is required on purpose: a patch that leaves it out must still pass.
const metadataSchema = z.object({
  owner: z.string(),
  credit: z.string().optional(),
  year: z.number().optional(),
  seo: z.object({ title: z.string().optional() }).optional(),
  bag: z.record(z.string(), z.unknown()).optional(),
})

it('against the project metadata schema: refuses a custom field written with the wrong type', async () => {
  const result = await updateAsset(
    { assetId: 'a1', customMetadata: { year: 'nineteen' } },
    metadataSchema,
  )

  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toContain('year')
})

it('against the project metadata schema: refuses a key the project does not define', async () => {
  const result = await updateAsset(
    { assetId: 'a1', customMetadata: { copright: 'ACME' } },
    metadataSchema,
  )

  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toContain('"copright" is not a field')
  expect(result.content[0]!.text).toContain('describe_asset_metadata')
})

it('against the project metadata schema: refuses one nested inside a declared field', async () => {
  const result = await updateAsset(
    { assetId: 'a1', customMetadata: { seo: { tilte: 'typo' } } },
    metadataSchema,
  )

  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toContain('"seo.tilte" is not a field')
})

// A field typed as a record keeps every key, so nothing is undeclared.
it('against the project metadata schema: allows any key under a field typed as a record', async () => {
  client.queue(existing(), written)

  const result = await updateAsset(
    { assetId: 'a1', customMetadata: { bag: { anything: 1 } } },
    metadataSchema,
  )

  expect(result.isError).toBeFalsy()
})

it('against the project metadata schema: accepts a partial patch, and a null that deletes an undeclared key', async () => {
  client.queue(existing(), written)

  const result = await updateAsset(
    { assetId: 'a1', customMetadata: { credit: 'Ada', licence: null } },
    metadataSchema,
  )

  expect(result.isError).toBeFalsy()
})

it('against the project metadata schema: stores the parsed value of a field', async () => {
  client.queue(existing(), written)

  await updateAsset(
    { assetId: 'a1', customMetadata: { credit: '  Ada  ' } },
    z.object({ credit: z.string().trim().optional() }),
  )

  expect(writtenVariables()['customMetadata']).toMatchObject({ credit: 'Ada' })
})

it('against the project metadata schema: refuses a patch that breaks a refinement', async () => {
  client.queue(existing())

  const result = await updateAsset(
    { assetId: 'a1', customMetadata: { from: 10, to: 5 } },
    z
      .object({ from: z.number().optional(), to: z.number().optional() })
      .loose()
      .refine(
        ({ from, to }) => from === undefined || to === undefined || from <= to,
        {
          message: 'from exceeds to',
        },
      ),
  )

  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toContain('from exceeds to')
})

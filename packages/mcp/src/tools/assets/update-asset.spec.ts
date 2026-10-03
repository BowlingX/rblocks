import { beforeEach, describe, expect, it } from 'vitest'
import * as z from 'zod'

import {
  AssetMetadataQuery,
  UpdateAssetMetadataMutation,
} from '#graphql/operations.js'
import {
  answer,
  callTool,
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

function existing() {
  return answer(AssetMetadataQuery, {
    assets: {
      nodes: [
        {
          rowId: 'a1',
          state: 'ready',
          altText: 'Old alt',
          caption: 'Old caption',
          watermark: true,
          watermarkPosition: 'se',
          tags: ['hero', 'winter'],
          customMetadata: { credit: 'Ada', licence: 'CC0' },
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

const renamed = answer(RenameAssetNodeMutation, {})

function writtenVariables() {
  return client.lastCall().variables
}

beforeEach(() => {
  client = recordingClient()
})

describe('update_asset', () => {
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
    client.queue(existing(), written, renamed)

    await updateAsset({ assetId: 'a1', nodeRowId: 'n1', name: 'Hero shot' })

    expect(client.lastCall().query).toContain('McpRenameAssetNode')
    expect(writtenVariables()).toMatchObject({
      nodeId: 'n1',
      name: 'Hero shot',
    })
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

  describe('against the project metadata schema', () => {
    // `owner` is required on purpose: a patch that leaves it out must still pass.
    const metadataSchema = z.object({
      owner: z.string(),
      credit: z.string().optional(),
      year: z.number().optional(),
      seo: z.object({ title: z.string().optional() }).optional(),
      bag: z.record(z.string(), z.unknown()).optional(),
    })

    it('refuses a custom field written with the wrong type', async () => {
      const result = await updateAsset(
        { assetId: 'a1', customMetadata: { year: 'nineteen' } },
        metadataSchema,
      )

      expect(result.isError).toBe(true)
      expect(result.content[0]!.text).toContain('year')
    })

    it('refuses a key the project does not define', async () => {
      const result = await updateAsset(
        { assetId: 'a1', customMetadata: { copright: 'ACME' } },
        metadataSchema,
      )

      expect(result.isError).toBe(true)
      expect(result.content[0]!.text).toContain('"copright" is not a field')
      expect(result.content[0]!.text).toContain('describe_asset_metadata')
    })

    it('refuses one nested inside a declared field', async () => {
      const result = await updateAsset(
        { assetId: 'a1', customMetadata: { seo: { tilte: 'typo' } } },
        metadataSchema,
      )

      expect(result.isError).toBe(true)
      expect(result.content[0]!.text).toContain('"seo.tilte" is not a field')
    })

    // A field typed as a record keeps every key, so nothing is undeclared.
    it('allows any key under a field typed as a record', async () => {
      client.queue(existing(), written)

      const result = await updateAsset(
        { assetId: 'a1', customMetadata: { bag: { anything: 1 } } },
        metadataSchema,
      )

      expect(result.isError).toBeFalsy()
    })

    it('accepts a partial patch, and a null that deletes an undeclared key', async () => {
      client.queue(existing(), written)

      const result = await updateAsset(
        { assetId: 'a1', customMetadata: { credit: 'Ada', licence: null } },
        metadataSchema,
      )

      expect(result.isError).toBeFalsy()
    })
  })
})

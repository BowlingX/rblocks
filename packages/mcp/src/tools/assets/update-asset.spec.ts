import { beforeEach, describe, expect, it } from 'vitest'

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

function updateAsset(args: UpdateAssetInput) {
  return callTool((server) => registerUpdateAssetTool(server, client.gql), args)
}

function existing() {
  return answer(AssetMetadataQuery, {
    assets: {
      nodes: [
        {
          rowId: 'a1',
          state: 'ready',
          altText: 'Old alt',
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
  it('keeps tags and custom metadata when only alt text is set', async () => {
    client.queue(existing(), written)

    await updateAsset({ assetId: 'a1', altText: 'New alt' })

    expect(writtenVariables()).toMatchObject({
      altText: 'New alt',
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
})

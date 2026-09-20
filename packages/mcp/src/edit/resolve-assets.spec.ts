import { describe, expect, it } from 'vitest'

import type { RichTextSchemaConstraint } from '#registry/richtext-constraints.js'

import { AssetPreviewsQuery } from '#graphql/operations.js'
import { answer, recordingClient } from '#tools/__fixtures__/tool-harness.js'

import type { ResolvedAsset } from './resolve-assets.js'

import { linkedParagraph } from './__fixtures__/pm.js'
import {
  applyAssetResolutions,
  embeddedAssetIds,
  fetchAssets,
} from './resolve-assets.js'

const ASSET_ID = '00000000-0000-4000-8000-000000000001'
const OTHER_ID = '00000000-0000-4000-8000-000000000002'

const TYPENAME: Record<string, string> = {
  image: 'ImageAsset',
  video: 'VideoAsset',
}

/** `assetPreviews` returns the asset, so a row is typed by its subtype. */
function previews(...nodes: { id: string; kind: string; state: string }[]) {
  return answer(AssetPreviewsQuery, {
    assetPreviews: nodes.map((node) => ({
      __typename: TYPENAME[node.kind] ?? 'FileAsset',
      rowId: node.id,
      category: node.kind,
      state: node.state,
    })) as never,
  })
}

const IMAGES: RichTextSchemaConstraint = {
  path: 'body',
  features: 'auto',
  assetKinds: ['image'],
}

const ANY: RichTextSchemaConstraint = {
  path: 'body',
  features: 'auto',
  assetKinds: 'any',
}

function assetNode(id: string, attrs: Record<string, unknown> = {}) {
  return { type: 'asset', attrs: { id, kind: 'image', ...attrs } }
}

function doc(...content: unknown[]) {
  return { type: 'doc', content }
}

function library(...assets: ResolvedAsset[]) {
  return new Map(assets.map((asset) => [asset.id, asset]))
}

const READY: ResolvedAsset = {
  id: 'a1',
  kind: 'image',
  width: 1600,
  height: 900,
  thumbhash: 'real-hash',
}

const assetLinkMark = (id: string, kind = 'other') => ({
  type: 'link',
  attrs: { kind: 'asset', asset: { $asset: true, id, kind } },
})

describe('embeddedAssetIds', () => {
  it('finds ids on asset nodes and asset link marks, deduped', () => {
    const value = doc(assetNode('a1'), assetNode('a1'), {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'x',
          marks: [assetLinkMark('a2')],
        },
      ],
    })
    expect(embeddedAssetIds(value).toSorted()).toEqual(['a1', 'a2'])
  })

  it('ignores a link mark that points at no asset', () => {
    const value = doc({
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'x',
          marks: [{ type: 'link', attrs: { kind: 'external', href: '/x' } }],
        },
      ],
    })
    expect(embeddedAssetIds(value)).toEqual([])
  })

  it('finds nothing in richtext without assets', () => {
    expect(embeddedAssetIds(doc({ type: 'paragraph' }))).toEqual([])
  })
})

describe('applyAssetResolutions', () => {
  it('rejects an id the library does not have', () => {
    const value = doc(assetNode('missing'))
    expect(applyAssetResolutions(value, ANY, library()).join(' ')).toContain(
      'not in the library',
    )
  })

  it.each([
    ['an object', { id: 'a1' }],
    ['a bare id', 'a1'],
  ])('builds the marker a link mark stores from %s', (_label, asset) => {
    const attrs: Record<string, unknown> = { kind: 'asset', asset }
    const value = doc(linkedParagraph(attrs))

    expect(applyAssetResolutions(value, ANY, library(READY))).toEqual([])
    expect(attrs['asset']).toEqual({ $asset: true, id: 'a1', kind: 'image' })
  })

  it('overwrites a caller-supplied snapshot with the real one', () => {
    const value = doc(
      assetNode('a1', { width: 99, height: 99, thumbhash: 'fake' }),
    )
    expect(applyAssetResolutions(value, ANY, library(READY))).toEqual([])
    expect(value.content[0]).toMatchObject({
      attrs: { width: 1600, height: 900, thumbhash: 'real-hash' },
    })
  })

  it('corrects a lied-about kind rather than trusting it', () => {
    const value = doc(assetNode('a1', { kind: 'video' }))
    expect(applyAssetResolutions(value, ANY, library(READY))).toEqual([])
    expect(value.content[0]).toMatchObject({ attrs: { kind: 'image' } })
  })

  it("rejects an asset the field's accept list excludes", () => {
    const video: ResolvedAsset = { ...READY, id: 'v1', kind: 'video' }
    const value = doc(assetNode('v1', { kind: 'video' }))
    expect(
      applyAssetResolutions(value, IMAGES, library(video)).join(' '),
    ).toContain('does not accept')
  })

  it('rejects an asset node with no id at all', () => {
    const value = doc({ type: 'asset', attrs: { kind: 'image' } })
    expect(applyAssetResolutions(value, ANY, library()).join(' ')).toContain(
      'no asset id',
    )
  })

  it('resolves an asset link mark but leaves it no dimensions', () => {
    const value = doc({
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'x',
          marks: [assetLinkMark('a1', 'video')],
        },
      ],
    })
    expect(applyAssetResolutions(value, ANY, library(READY))).toEqual([])
    const mark = (value.content[0] as { content: { marks: unknown[] }[] })
      .content[0]!.marks[0]
    expect(mark).toMatchObject({ attrs: { asset: { kind: 'image' } } })
    expect(mark).not.toHaveProperty('attrs.asset.width')
  })
})

describe('fetchAssets', () => {
  it('asks only for ids that could be assets, and not at all when none are', async () => {
    const client = recordingClient()
    await expect(fetchAssets(client.gql, ['nope', ''])).resolves.toEqual(
      new Map(),
    )
    expect(client.sent).toEqual([])
  })

  it('drops previews that are not ready, so a soft-deleted asset reads as missing', async () => {
    const client = recordingClient()
    client.respondWith(
      previews(
        { id: ASSET_ID, kind: 'image', state: 'processing' },
        { id: OTHER_ID, kind: 'image', state: 'ready' },
      ),
    )
    const byId = await fetchAssets(client.gql, [ASSET_ID, OTHER_ID, 'nope'])
    expect([...byId.keys()]).toEqual([OTHER_ID])
    expect(client.lastCall().variables).toEqual({ ids: [ASSET_ID, OTHER_ID] })
  })

  it('normalises the dimensions a preview leaves out', async () => {
    const client = recordingClient()
    client.respondWith(previews({ id: ASSET_ID, kind: 'file', state: 'ready' }))
    const byId = await fetchAssets(client.gql, [ASSET_ID])
    expect(byId.get(ASSET_ID)).toEqual({
      id: ASSET_ID,
      kind: 'file',
      width: null,
      height: null,
      thumbhash: null,
    })
  })
})

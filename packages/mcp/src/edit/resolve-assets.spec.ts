import { describe, expect, it } from 'vitest'

import type { RichTextSchemaConstraint } from '../registry/richtext-constraints.js'
import type { ResolvedAsset } from './resolve-assets.js'

import { applyAssetResolutions, embeddedAssetIds } from './resolve-assets.js'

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

  it('stamps the $asset marker a link mark stores', () => {
    const mark = { type: 'link', attrs: { kind: 'asset', asset: { id: 'a1' } } }
    const value = doc({
      type: 'paragraph',
      content: [{ type: 'text', text: 'x', marks: [mark] }],
    })

    expect(applyAssetResolutions(value, ANY, library(READY))).toEqual([])
    expect(mark.attrs.asset).toEqual({ $asset: true, id: 'a1', kind: 'image' })
  })

  it('overwrites a caller-supplied snapshot with the real one', () => {
    // The snapshot renders with no query, so a supplied value would be
    // authoritative and unverified.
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

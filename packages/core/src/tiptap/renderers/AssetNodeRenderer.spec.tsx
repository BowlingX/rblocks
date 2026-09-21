import { Children, isValidElement, type ReactNode } from 'react'

import type { Node } from '@tiptap/pm/model'

import { describe, expect, it } from 'vitest'

import type { AssetDeliveryRaw } from '#fields/asset/types.js'

import { readAssetNodeAttrs } from '#tiptap/extensions/asset-attrs.js'
import { assetNodeVariantKey } from '#tiptap/extensions/asset-node.js'

import { createAssetDeliveryRenderer } from './AssetNodeRenderer.js'

const IMAGE: AssetDeliveryRaw = {
  id: 'a1b2c3d4-1234-4abc-8def-1234567890ab',
  kind: 'image',
  mimeType: 'image/png',
  width: 800,
  height: 500,
  thumbhash: '1QcSHQRnh493V4dIh4eXh1h4kJUI',
  src: 'signed/800',
  sources: [{ width: 800, url: 'signed/800' }],
  downloadUrl: 'dl',
  altText: 'A photo',
  caption: null,
  customMetadata: null,
  transform: null,
}

const VIDEO: AssetDeliveryRaw = {
  ...IMAGE,
  id: 'b1b2c3d4-1234-4abc-8def-1234567890ab',
  kind: 'video',
  thumbhash: null,
  src: null,
  sources: [],
}

function elementTypes(node: ReactNode): unknown[] {
  if (!isValidElement<{ children?: ReactNode }>(node)) return []
  return [
    node.type,
    ...Children.toArray(node.props.children).flatMap(elementTypes),
  ]
}

function renderedTypes(raw: AssetDeliveryRaw, figure: boolean) {
  const attrs = { id: raw.id, kind: raw.kind }
  const key = assetNodeVariantKey(readAssetNodeAttrs(attrs))
  const render = createAssetDeliveryRenderer(new Map([[key, raw]]), null, {
    figure,
  })
  return elementTypes(render({ node: { attrs } as unknown as Node }))
}

describe('createAssetDeliveryRenderer', () => {
  it.each([
    ['a figure image', IMAGE, true, ['figure', 'img', 'figcaption']],
    ['a plain image', IMAGE, false, ['img']],
    ['a video', VIDEO, true, ['figure', 'video', 'track', 'figcaption']],
    [
      'a thumbhash placeholder',
      { ...IMAGE, src: null, sources: [] },
      true,
      ['figure', 'img', 'figcaption'],
    ],
  ])('returns host elements only for %s', (_name, raw, figure, expected) => {
    expect(renderedTypes(raw, figure)).toEqual(expected)
  })
})

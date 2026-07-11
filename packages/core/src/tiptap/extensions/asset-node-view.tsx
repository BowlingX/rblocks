'use client'

import { useMemo } from 'react'

import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react'
import { useIntl } from 'react-intl'

import type { RichTextAssetsMeta } from '#schema'

import {
  assetDownloadUrl,
  imageProxySources,
  thumbhashToDataUrl,
} from '#cms/assets'
import { useAssetProxyBase } from '#cms/assets/proxy-context.jsx'

import { type AssetNodeAttrs } from './asset-attrs.js'
import { messages } from './asset-node-view.lang.js'
import styles from './asset-node.module.css'

function AssetMedia({
  attrs,
  assets,
}: {
  attrs: AssetNodeAttrs
  assets: RichTextAssetsMeta | null
}) {
  const base = useAssetProxyBase()
  const intl = useIntl()
  const placeholder =
    attrs.kind === 'image' ? thumbhashToDataUrl(attrs.thumbhash) : undefined
  const placeholderStyle = useMemo(
    () =>
      placeholder ? { backgroundImage: `url(${placeholder})` } : undefined,
    [placeholder],
  )
  if (!attrs.id) return null

  if (attrs.kind === 'image') {
    const { src, sources } = imageProxySources(attrs.id, assets?.image, base)
    return (
      // oxlint-disable-next-line next/no-img-element
      <img
        className={styles['image']}
        src={src ?? undefined}
        srcSet={sources.map((s) => `${s.url} ${s.width}w`).join(', ')}
        width={attrs.width ?? undefined}
        height={attrs.height ?? undefined}
        alt=""
        loading="lazy"
        style={placeholderStyle}
      />
    )
  }

  if (attrs.kind === 'video') {
    return (
      <video
        className={styles['video']}
        src={assetDownloadUrl(attrs.id, base)}
        aria-label={intl.formatMessage(messages.videoLabel)}
        controls
      >
        <track kind="captions" />
      </video>
    )
  }

  return null
}

export function AssetNodeView({ node, selected, extension }: NodeViewProps) {
  const assets = (extension.options as { assets?: RichTextAssetsMeta | null })
    .assets
  return (
    <NodeViewWrapper
      className={selected ? styles['selectedNode'] : undefined}
      data-drag-handle
    >
      <AssetMedia
        attrs={node.attrs as AssetNodeAttrs}
        assets={assets ?? null}
      />
    </NodeViewWrapper>
  )
}

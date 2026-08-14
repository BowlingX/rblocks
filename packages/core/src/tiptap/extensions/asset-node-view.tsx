'use client'

import { useMemo } from 'react'

import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react'
import { cx } from 'cva'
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
  nodeClass,
}: {
  attrs: AssetNodeAttrs
  assets: RichTextAssetsMeta | null
  /** The field's own `nodeClasses.asset`, so editing shows what rendering will. */
  nodeClass?: string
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
    const { src, sources } = imageProxySources(attrs.id, {
      image: assets?.image,
      basePath: base,
    })
    return (
      // oxlint-disable-next-line next/no-img-element
      <img
        className={cx(styles['image'], nodeClass)}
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
        className={cx(styles['video'], nodeClass)}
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
  const options = extension.options as {
    assets?: RichTextAssetsMeta | null
    HTMLAttributes?: Record<string, string>
  }
  return (
    <NodeViewWrapper
      className={selected ? styles['selectedNode'] : undefined}
      data-drag-handle
    >
      <AssetMedia
        attrs={node.attrs as AssetNodeAttrs}
        assets={options.assets ?? null}
        nodeClass={options.HTMLAttributes?.['class']}
      />
    </NodeViewWrapper>
  )
}

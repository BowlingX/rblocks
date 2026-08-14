'use client'

import { useMemo } from 'react'

import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react'
import { cx } from 'cva'
import { useIntl } from 'react-intl'

import type { RichTextAssetsMeta } from '#schema'

import {
  assetDownloadUrl,
  imageEditOptions,
  imageProxySources,
  outputSizeOf,
  thumbhashToDataUrl,
} from '#cms/assets'
import { useAssetProxyBase } from '#cms/assets/proxy-context.jsx'

import {
  type AssetNodeAttrs,
  imageLoadingProps,
  readAssetNodeAttrs,
} from './asset-attrs.js'
import { messages } from './asset-node-view.lang.js'
import styles from './asset-node.module.css'

interface MediaProps {
  id: string
  attrs: AssetNodeAttrs
  /** The field's own `nodeClasses.asset`, so editing shows what rendering will. */
  nodeClass?: string
}

function AssetImageMedia({
  id,
  attrs,
  assets,
  nodeClass,
}: MediaProps & { assets: RichTextAssetsMeta | null }) {
  const base = useAssetProxyBase()
  const placeholder = thumbhashToDataUrl(attrs.thumbhash)
  const placeholderStyle = useMemo(
    () =>
      placeholder ? { backgroundImage: `url(${placeholder})` } : undefined,
    [placeholder],
  )
  const { src, sources } = imageProxySources(id, {
    image: assets?.image,
    edit: imageEditOptions(attrs.image),
    basePath: base,
  })
  const size = outputSizeOf(attrs.image, attrs.width, attrs.height)

  return (
    // oxlint-disable-next-line next/no-img-element
    <img
      className={cx(styles['image'], nodeClass)}
      src={src ?? undefined}
      srcSet={sources.map((s) => `${s.url} ${s.width}w`).join(', ')}
      width={size.width ?? undefined}
      height={size.height ?? undefined}
      alt={attrs.alt ?? ''}
      {...imageLoadingProps(attrs.priority)}
      style={placeholderStyle}
    />
  )
}

function AssetVideoMedia({ id, attrs, nodeClass }: MediaProps) {
  const base = useAssetProxyBase()
  const intl = useIntl()

  return (
    <video
      className={cx(styles['video'], nodeClass)}
      src={assetDownloadUrl(id, base)}
      aria-label={attrs.alt ?? intl.formatMessage(messages.videoLabel)}
      controls
    >
      <track kind="captions" />
    </video>
  )
}

function AssetMedia({
  attrs,
  assets,
  nodeClass,
}: {
  attrs: AssetNodeAttrs
  assets: RichTextAssetsMeta | null
  nodeClass?: string
}) {
  if (!attrs.id) return null
  if (attrs.kind === 'image') {
    return (
      <AssetImageMedia
        id={attrs.id}
        attrs={attrs}
        assets={assets}
        nodeClass={nodeClass}
      />
    )
  }
  if (attrs.kind === 'video') {
    return <AssetVideoMedia id={attrs.id} attrs={attrs} nodeClass={nodeClass} />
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
        attrs={readAssetNodeAttrs(node.attrs)}
        assets={options.assets ?? null}
        nodeClass={options.HTMLAttributes?.['class']}
      />
    </NodeViewWrapper>
  )
}

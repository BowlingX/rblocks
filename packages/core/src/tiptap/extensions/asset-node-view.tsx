'use client'

import { type ComponentProps, type ReactNode, useMemo } from 'react'

import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react'
import { cx } from 'cva'
import { ImageOff } from 'lucide-react'
import { useIntl } from 'react-intl'

import {
  useAssetGone,
  useAssetRecord,
} from '#cms/assets/asset-records-context.js'
import { useAssetProxyBase } from '#cms/assets/proxy-context.jsx'
import { assetResolverInput, editorAssetRow } from '#fields/asset/resolver.js'
import { projectAsset } from '#fields/asset/select.js'
import { AssetFigure, AssetMedia } from '#tiptap/renderers/AssetFigure.jsx'

import type { AssetNodeOptions } from './asset-node.js'

import { type AssetNodeAttrs, readAssetNodeAttrs } from './asset-attrs.js'
import { messages } from './asset-node-view.lang.js'
import { markerFromAssetNodeAttrs } from './asset-node.js'
import styles from './asset-node.module.css'
import { useAssetCaptionEdit } from './use-asset-caption-edit.js'

function useAssetDelivery(
  attrs: AssetNodeAttrs,
  assets: AssetNodeOptions['assets'],
  gone: boolean,
) {
  const base = useAssetProxyBase()
  const record = useAssetRecord(attrs.id)
  const marker = markerFromAssetNodeAttrs(attrs)
  if (!marker || gone) return null
  const { config } = assetResolverInput(marker, assets)
  const row = editorAssetRow(marker, config, base, record)
  return projectAsset(row, marker, assets ?? {})
}

type MediaProps = ComponentProps<typeof AssetMedia>

function AssetVideoMedia(props: MediaProps) {
  const intl = useIntl()
  return (
    <AssetMedia
      {...props}
      videoLabel={intl.formatMessage(messages.videoLabel)}
    />
  )
}

interface FigureNodeViewProps {
  node: Pick<NodeViewProps, 'editor' | 'getPos' | 'updateAttributes'>
  selected: boolean
  classes: AssetNodeOptions['nodeClasses']
  caption: string | null
  /** The placement shows no caption, so the empty one stays hidden while selected. */
  captionOff: boolean
  className?: string
  children: ReactNode
}

function FigureNodeView({
  node,
  selected,
  classes,
  caption,
  captionOff,
  className,
  children,
}: FigureNodeViewProps) {
  const intl = useIntl()
  const edit = useAssetCaptionEdit(
    node,
    intl.formatMessage(messages.captionLabel),
    caption,
  )
  const shown = !captionOff && (!!edit.caption || (edit.editable && selected))
  const captionProps = useMemo(
    () => ({
      ...edit.props,
      hidden: !shown,
      className: cx(styles['caption'], classes?.assetCaption),
      'data-placeholder': intl.formatMessage(messages.captionPlaceholder),
    }),
    [edit.props, shown, classes, intl],
  )
  return (
    <AssetFigure
      wrapper={NodeViewWrapper}
      as="figure"
      className={className}
      classes={classes}
      caption={edit.caption}
      captionProps={captionProps}
    >
      {children}
    </AssetFigure>
  )
}

function GoneAsset() {
  const intl = useIntl()
  return (
    <span className={styles['gone']} data-drag-handle>
      <ImageOff aria-hidden />
      {intl.formatMessage(messages.assetGone)}
    </span>
  )
}

export function AssetNodeView(props: NodeViewProps) {
  const { node, selected, extension } = props
  const { assets, nodeClasses, HTMLAttributes } =
    extension.options as AssetNodeOptions
  const attrs = readAssetNodeAttrs(node.attrs)
  const gone = useAssetGone(attrs.id)
  const delivery = useAssetDelivery(attrs, assets, gone)
  const wrapperClass = selected ? styles['selectedNode'] : undefined

  if (gone) {
    return (
      <NodeViewWrapper className={wrapperClass}>
        <GoneAsset />
      </NodeViewWrapper>
    )
  }

  const Media = delivery?.kind === 'video' ? AssetVideoMedia : AssetMedia
  const media = delivery && (
    <Media
      delivery={delivery}
      className={cx(styles[delivery.kind], HTMLAttributes['class'])}
      data-drag-handle
    />
  )

  if (!assets?.figure) {
    return <NodeViewWrapper className={wrapperClass}>{media}</NodeViewWrapper>
  }
  return (
    <FigureNodeView
      node={props}
      selected={selected}
      classes={nodeClasses}
      caption={delivery?.caption ?? null}
      captionOff={attrs.caption === ''}
      className={wrapperClass}
    >
      {media}
    </FigureNodeView>
  )
}

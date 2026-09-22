import type { ComponentProps, ElementType, ReactNode } from 'react'

import { cx } from 'cva'

import type { AssetDelivery } from '#fields/asset/types.js'
import type { RichTextNodeClasses } from '#schema'

import { objectPositionOf } from '#cms/assets/image-options.js'
import { thumbhashPlaceholderStyle } from '#cms/assets/thumbhash-placeholder.js'

import styles from './AssetFigure.module.css'

function imageStyle(delivery: AssetDelivery<unknown>) {
  return {
    ...thumbhashPlaceholderStyle(delivery.thumbhash),
    objectPosition: objectPositionOf(delivery.focus),
  }
}

interface AssetMediaProps {
  delivery: AssetDelivery<unknown>
  className?: string
  videoLabel?: string
  /** Set by the editor, where the media is what drags the node. */
  'data-drag-handle'?: boolean
}

export function AssetMedia({
  delivery,
  className,
  videoLabel = 'Video',
  'data-drag-handle': dragHandle,
}: AssetMediaProps) {
  if (delivery.kind === 'image') {
    return (
      // oxlint-disable-next-line next/no-img-element
      <img
        className={className}
        data-drag-handle={dragHandle}
        src={delivery.src ?? undefined}
        srcSet={
          delivery.sources
            .map((source) => `${source.url} ${source.width}w`)
            .join(', ') || undefined
        }
        width={delivery.width ?? undefined}
        height={delivery.height ?? undefined}
        alt={delivery.alt ?? ''}
        {...(delivery.priority
          ? { fetchPriority: 'high' as const, loading: 'eager' as const }
          : { loading: 'lazy' as const })}
        style={imageStyle(delivery)}
      />
    )
  }
  if (delivery.kind !== 'video') return null
  return (
    <video
      className={className}
      data-drag-handle={dragHandle}
      src={delivery.downloadUrl ?? undefined}
      aria-label={delivery.alt ?? videoLabel}
      controls
    >
      <track kind="captions" />
    </video>
  )
}

interface AssetFigureProps {
  /** The element or component rendered as the `<figure>`; the editor passes its node view wrapper. */
  wrapper?: ElementType
  /** The tag a component `wrapper` renders. */
  as?: 'figure'
  classes: RichTextNodeClasses | null | undefined
  caption: string | null
  /** Overrides of the `<figcaption>`; the editor makes it editable in place. */
  captionProps?: ComponentProps<'figcaption'> & { 'data-placeholder'?: string }
  className?: string
  children: ReactNode
}

/** The `figure: true` markup, the same in the editor and in static output. */
export function AssetFigure({
  wrapper: Wrapper = 'figure',
  as,
  classes,
  caption,
  captionProps,
  className,
  children,
}: AssetFigureProps) {
  return (
    <Wrapper
      as={as}
      className={cx(styles['figure'], className, classes?.assetFigure)}
    >
      {children}
      <figcaption
        className={classes?.assetCaption}
        hidden={!caption}
        {...captionProps}
      >
        {caption}
      </figcaption>
    </Wrapper>
  )
}

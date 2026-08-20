'use client'

import { useCallback } from 'react'

import type { AssetDelivery, AssetDeliverySource } from '@rblocks/core/fields'

import { objectPositionOf } from '@rblocks/core/cms/assets/image-options.js'
import { thumbhashToDataUrl } from '@rblocks/core/cms/assets/thumbhash-placeholder.js'
import Image, { type ImageLoader } from 'next/image'

interface AssetImageProps {
  delivery: AssetDelivery<unknown>
  sizes?: string
  className?: string
  fill?: boolean
}

function nearestSourceUrl(sources: AssetDeliverySource[], width: number) {
  return (sources.find((s) => s.width >= width) ?? sources.at(-1))?.url
}

function useAssetLoader(sources: AssetDeliverySource[]) {
  return useCallback<ImageLoader>(
    ({ src, width }) => nearestSourceUrl(sources, width) ?? src,
    [sources],
  )
}

function dimensionProps(delivery: AssetDelivery<unknown>, fill: boolean) {
  if (fill) return { fill: true }
  if (delivery.width == null || delivery.height == null) return null
  return { width: delivery.width, height: delivery.height }
}

function imagePlaceholder(thumbhash: string | null | undefined) {
  const blurDataURL = thumbhashToDataUrl(thumbhash)
  const placeholder: 'blur' | 'empty' = blurDataURL ? 'blur' : 'empty'
  return { placeholder, blurDataURL }
}

function priorityProps(priority: boolean) {
  return priority ? { priority, fetchPriority: 'high' as const } : {}
}

function focusStyle(focus: AssetDelivery<unknown>['focus']) {
  return { objectPosition: objectPositionOf(focus) }
}

export function AssetImage({
  delivery,
  sizes,
  className,
  fill = false,
}: AssetImageProps) {
  const loader = useAssetLoader(delivery.sources)
  const dimensions = dimensionProps(delivery, fill)

  if (!delivery.src || !dimensions) return null

  return (
    <Image
      {...dimensions}
      {...imagePlaceholder(delivery.thumbhash)}
      {...priorityProps(delivery.priority)}
      src={delivery.src}
      loader={loader}
      sizes={sizes}
      alt={delivery.alt ?? ''}
      className={className}
      style={focusStyle(delivery.focus)}
    />
  )
}

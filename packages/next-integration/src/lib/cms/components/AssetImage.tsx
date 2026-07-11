'use client'

import { useCallback } from 'react'

import type { AssetDelivery, AssetDeliverySource } from '@rblocks/core/fields'

import { thumbhashToDataUrl } from '@rblocks/core/cms/assets'
import Image, { type ImageLoader } from 'next/image'

interface AssetImageProps {
  delivery: AssetDelivery<unknown>
  sizes?: string
  className?: string
}

function nearestSourceUrl(
  sources: AssetDeliverySource[],
  width: number,
): string | undefined {
  return (sources.find((s) => s.width >= width) ?? sources.at(-1))?.url
}

export function AssetImage({ delivery, sizes, className }: AssetImageProps) {
  const { sources } = delivery
  const loader = useCallback<ImageLoader>(
    ({ src, width }) => nearestSourceUrl(sources, width) ?? src,
    [sources],
  )

  if (!delivery.src || delivery.width == null || delivery.height == null) {
    return null
  }

  const blurDataURL = thumbhashToDataUrl(delivery.thumbhash)
  return (
    <Image
      src={delivery.src}
      loader={loader}
      width={delivery.width}
      height={delivery.height}
      sizes={sizes}
      alt={delivery.alt ?? ''}
      placeholder={blurDataURL ? 'blur' : 'empty'}
      blurDataURL={blurDataURL}
      className={className}
    />
  )
}

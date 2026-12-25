import {
  BRAND_LIME_400,
  BRAND_PAPER,
  brandLockupDataUri,
} from '@rblocks/core/brand'
import { ImageResponse } from '@takumi-rs/image-response'
import { generate as DefaultImage } from 'fumadocs-ui/og/takumi'

interface PreviewImage {
  title: string
  description?: string
}

const lockupStyle = {
  width: 290,
  height: 84,
  backgroundImage: `url(${brandLockupDataUri({ markFill: BRAND_LIME_400, wordFill: BRAND_PAPER })})`,
  backgroundSize: '100% 100%',
}

export function previewImage({ title, description }: PreviewImage) {
  return new ImageResponse(
    <DefaultImage
      title={title}
      description={description}
      icon={<div style={lockupStyle} />}
      primaryColor={`${BRAND_LIME_400}59`}
      primaryTextColor={BRAND_LIME_400}
    />,
    { width: 1200, height: 630, format: 'webp' },
  )
}

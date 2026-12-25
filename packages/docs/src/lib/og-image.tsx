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

const titleStyle = { display: 'block', fontSize: 72, lineHeight: 1.1 }
const descriptionStyle = { display: 'block', fontSize: 44, lineHeight: 1.25 }

const lockupStyle = {
  width: 201,
  height: 80,
  backgroundImage: `url(${brandLockupDataUri({ reactiveFill: BRAND_PAPER, blocksFill: BRAND_LIME_400 })})`,
  backgroundSize: '100% 100%',
}

export function previewImage({ title, description }: PreviewImage) {
  return new ImageResponse(
    <DefaultImage
      title={<span style={titleStyle}>{title}</span>}
      description={<span style={descriptionStyle}>{description}</span>}
      icon={<div style={lockupStyle} />}
      primaryColor={`${BRAND_LIME_400}59`}
      primaryTextColor={BRAND_LIME_400}
    />,
    { width: 1200, height: 630, format: 'webp' },
  )
}

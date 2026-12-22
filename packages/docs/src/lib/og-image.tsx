import { BRAND_LIME_400, brandMarkDataUri } from '@rblocks/core/brand'
import { ImageResponse } from '@takumi-rs/image-response'
import { generate as DefaultImage } from 'fumadocs-ui/og/takumi'

import { siteName } from './metadata'

interface PreviewImage {
  title: string
  description?: string
}

const markStyle = {
  width: 50,
  height: 60,
  backgroundImage: `url(${brandMarkDataUri({ fill: BRAND_LIME_400 })})`,
  backgroundSize: '100% 100%',
}

export function previewImage({ title, description }: PreviewImage) {
  return new ImageResponse(
    <DefaultImage
      title={title}
      description={description}
      site={siteName}
      icon={<div style={markStyle} />}
      primaryColor={`${BRAND_LIME_400}59`}
      primaryTextColor={BRAND_LIME_400}
    />,
    { width: 1200, height: 630, format: 'webp' },
  )
}

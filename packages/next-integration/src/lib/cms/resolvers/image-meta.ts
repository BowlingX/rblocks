import type { ExternalResolverRegistry } from '@rblocks/core/cms'
import { defineResolver } from '@rblocks/core/schema/cms'
import { type ImageMetaData, imageMetaInput } from './image-meta.input'

const MOCK_IMAGE_META: Record<string, ImageMetaData> = {
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb': {
    alt: 'Landscape photography of mountain range under cloudy sky',
    width: 800,
    height: 533,
  },
  'https://images.unsplash.com/photo-1519681393784-d120267933ba': {
    alt: 'Starry night sky over snow-capped mountains',
    width: 800,
    height: 533,
  },
  'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05': {
    alt: 'Foggy forest with sunlight streaming through trees',
    width: 800,
    height: 533,
  },
}

function stripQuery(url: string) {
  const i = url.indexOf('?')
  return i === -1 ? url : url.slice(0, i)
}

export const imageMetaResolver = defineResolver(imageMetaInput, {
  load: async (inputs) => {
    await new Promise((r) => setTimeout(r, 400))
    return inputs.map((input) => {
      const meta = MOCK_IMAGE_META[stripQuery(input.url)]
      return (
        meta ?? {
          alt: `Image at ${input.url}`,
          width: 800,
          height: 600,
        }
      )
    })
  },
})

export const imageMetaResolvers: ExternalResolverRegistry = {
  [imageMetaResolver.name]: imageMetaResolver.adapter,
}

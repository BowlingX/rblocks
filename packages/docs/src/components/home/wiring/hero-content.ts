import type { ComponentProps } from 'react'

import { assetMarker } from '@rblocks/core/fields'

import {
  demoImageDataUrl,
  HERO_BACKGROUND as image,
} from '@/components/cms-mock/demo-assets'

import type { Hero } from './hero-snippet'

/** What the component gets once the values of the form are resolved. */
export const heroProps = {
  title: 'A day about building interfaces.',
  subtitle: 'Talks before lunch, one long workshop after it.',
  background: {
    status: 'resolved',
    error: null,
    input: assetMarker(image.id, 'image'),
    data: {
      id: image.id,
      kind: 'image',
      mimeType: 'image/jpeg',
      width: image.width,
      height: image.height,
      thumbhash: null,
      alt: null,
      caption: null,
      src: demoImageDataUrl(image),
      sources: [],
      downloadUrl: null,
      priority: false,
      focus: null,
      meta: {},
    },
  },
} satisfies Omit<ComponentProps<typeof Hero>, 'slots'>

import { imgproxyTransform } from '@rblocks/core/fields'
import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Images } from 'lucide-react'

import { asset } from '../asset-metadata'

export const assetShowcaseSchema = defineComponent({
  type: 'assetShowcase',
  displayLabel: 'Asset Showcase',
  treeIcon: <Images />,
  defaultValues: () => ({
    title: 'Asset Showcase',
    hero: null,
    gallery: [],
    body: { type: 'doc' },
  }),
  props: field.object({
    title: field.string({ label: 'Title' }),
    body: field.richtext({
      label: 'Body',
      assets: {
        accept: ['image'],
        image: { widths: [640, 1280] },
      },
    }),
    hero: asset({
      label: 'Hero image',
      accept: ['image'],
      image: {
        widths: [640, 1280, 1920],
        transform: imgproxyTransform().format('webp').quality(80),
      },
      map: ({ customMetadata }) => ({
        meta: { copyright: customMetadata?.copyright ?? null },
      }),
    }),
    gallery: asset({
      multiple: true,
      label: 'Gallery',
      accept: ['image', 'video'],
      maxItems: 6,
      image: { widths: [400, 800] },
    }),
  }),
})

export type AssetShowcaseProps = PropsOf<typeof assetShowcaseSchema>

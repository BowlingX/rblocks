import { defineResolverInput, field } from '@rblocks/core/schema'

export interface ImageMetaData {
  alt: string
  width: number
  height: number
}

export const imageMetaInput = defineResolverInput<ImageMetaData>()({
  name: 'imageMeta',
  input: field.object({
    url: field.string({ label: 'Image URL' }).default(''),
  }),
})

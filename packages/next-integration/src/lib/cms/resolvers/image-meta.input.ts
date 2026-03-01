import { defineResolverInput, field } from '@rblocks/core/schema/cms'

export interface ImageMetaData {
  alt: string
  width: number
  height: number
}

export const imageMetaInput = defineResolverInput<ImageMetaData>()({
  name: 'imageMeta',
  input: { url: field.string({ label: 'Image URL' }) },
})

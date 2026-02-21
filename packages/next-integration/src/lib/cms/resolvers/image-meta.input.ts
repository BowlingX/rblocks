import { defineResolverInput, field } from '@/lib/schema/cms'

export interface ImageMetaData {
  alt: string
  width: number
  height: number
}

export const imageMetaInput = defineResolverInput<ImageMetaData>()({
  name: 'imageMeta',
  input: { url: field.string({ label: 'Image URL' }) },
})

import type { FileAsset, ImageAsset, VideoAsset } from '#gql-types.js'

type ExtractedFields<TAsset, TKeys extends keyof TAsset> = {
  [K in TKeys]-?: Exclude<TAsset[K], undefined>
}

interface ExifCarrier {
  exif: Record<string, unknown> | null
}

export interface ImageMetadata
  extends
    ExtractedFields<ImageAsset, 'width' | 'height' | 'thumbhash' | 'sha256'>,
    ExifCarrier {
  kind: 'image'
}

export interface VideoMetadata
  extends
    ExtractedFields<VideoAsset, 'width' | 'height' | 'durationSeconds'>,
    ExifCarrier {
  kind: 'video'
}

export interface FileMetadata
  extends ExtractedFields<FileAsset, 'sha256'>, ExifCarrier {
  kind: 'other'
}

export type ExtractedMetadata = ImageMetadata | VideoMetadata | FileMetadata

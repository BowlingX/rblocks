import { createHmac } from 'node:crypto'

import { config } from '../../config.js'

export interface ImgproxyTransform {
  width: number
  height: number
  resize?: 'fit' | 'fill'
}

export function isImgproxyConfigured(): boolean {
  return Boolean(
    config.IMGPROXY_URL &&
    config.IMGPROXY_KEY &&
    config.IMGPROXY_SALT &&
    config.S3_BUCKET,
  )
}

export function buildImgproxyUrl(
  storageKey: string,
  transform: ImgproxyTransform,
): string {
  const source = Buffer.from(`s3://${config.S3_BUCKET}/${storageKey}`).toString(
    'base64url',
  )
  const resize = transform.resize ?? 'fit'
  const path = `/rs:${resize}:${transform.width}:${transform.height}/f:webp/${source}`
  const signature = createHmac(
    'sha256',
    Buffer.from(config.IMGPROXY_KEY!, 'hex'),
  )
    .update(Buffer.from(config.IMGPROXY_SALT!, 'hex'))
    .update(path)
    .digest('base64url')
  return `${config.IMGPROXY_URL!.replace(/\/+$/u, '')}/${signature}${path}`
}

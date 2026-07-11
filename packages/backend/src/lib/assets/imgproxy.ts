import { format, type ImgproxyOptions } from '@rblocks/core/cms/assets'
import { createHmac } from 'node:crypto'

import { config } from '../../config.js'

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
  options: ImgproxyOptions = new Map(),
): string {
  const segments = [...options.values()]
  if (!options.has('f')) segments.push(format('webp'))
  const source = Buffer.from(`s3://${config.S3_BUCKET}/${storageKey}`).toString(
    'base64url',
  )
  const path = `/${[...segments, source].join('/')}`
  const signature = createHmac(
    'sha256',
    Buffer.from(config.IMGPROXY_KEY!, 'hex'),
  )
    .update(Buffer.from(config.IMGPROXY_SALT!, 'hex'))
    .update(path)
    .digest('base64url')
  return `${config.IMGPROXY_URL!.replace(/\/+$/u, '')}/${signature}${path}`
}

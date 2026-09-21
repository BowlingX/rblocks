import {
  type Anchor,
  type AssetWatermark,
  format,
  type ImgproxyOptions,
  readWatermarkPlacement,
} from '@rblocks/core/cms/assets'
import { createHmac } from 'node:crypto'

import { config } from '#config.js'

import { appliedWatermark, type WatermarkColumns } from './watermark.js'

export function isImgproxyConfigured() {
  return Boolean(
    config.IMGPROXY_URL &&
    config.IMGPROXY_KEY &&
    config.IMGPROXY_SALT &&
    config.S3_BUCKET,
  )
}

function buildImgproxyUrl(storageKey: string, segments: string[]) {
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

const WATERMARK_GRAVITY: Record<Anchor, string> = {
  nw: 'nowe',
  n: 'no',
  ne: 'noea',
  e: 'ea',
  se: 'soea',
  s: 'so',
  sw: 'sowe',
  w: 'we',
}

function watermarkSegments({ position }: AssetWatermark) {
  const offset = config.ASSET_WATERMARK_OFFSET
  return [
    `wm:${config.ASSET_WATERMARK_OPACITY}:${WATERMARK_GRAVITY[position]}:${offset}:${offset}:${config.ASSET_WATERMARK_SCALE}`,
    `cb:${config.ASSET_WATERMARK_VERSION}`,
  ]
}

function optionSegments(options: ImgproxyOptions, raster: boolean) {
  const segments = [...options.values()]
  if (!options.has('f')) segments.push(format('webp'))
  return raster
    ? segments.map((segment) => (segment === 'f:svg' ? format('png') : segment))
    : segments
}

interface RenditionSource extends WatermarkColumns {
  storage_key: string
}

/** Signs renditions of one asset and forces its watermark on, unless the `wmp` of `placement` switches or moves it; without `placement` the asset alone decides. `clean` skips the mark and is for the authenticated crop source only. */
export function renditionSigner(
  source: RenditionSource,
  mode: 'delivery' | 'clean',
  placement?: ImgproxyOptions,
) {
  const watermark =
    mode === 'clean'
      ? null
      : appliedWatermark(source, placement && readWatermarkPlacement(placement))
  const sign = (options: ImgproxyOptions = new Map()) => {
    const signed = new Map(options)
    signed.delete('wmp')
    if (!watermark) {
      return buildImgproxyUrl(source.storage_key, optionSegments(signed, false))
    }
    return buildImgproxyUrl(source.storage_key, [
      ...optionSegments(signed, true),
      ...watermarkSegments(watermark),
    ])
  }
  return Object.assign(sign, { watermark })
}

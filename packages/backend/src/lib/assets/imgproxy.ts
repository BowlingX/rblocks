import {
  type Anchor,
  type AssetWatermark,
  format,
  type ImgproxyOptions,
  readWatermarkPlacement,
  resize,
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

let signing: { key: Buffer; salt: Buffer; baseUrl: string } | undefined

function signingMaterial() {
  signing ??= {
    key: Buffer.from(config.IMGPROXY_KEY!, 'hex'),
    salt: Buffer.from(config.IMGPROXY_SALT!, 'hex'),
    baseUrl: config.IMGPROXY_URL!.replace(/\/+$/u, ''),
  }
  return signing
}

/** The address the backend fetches a signed rendition from; the signature covers only the path. */
export function imgproxyFetchUrl(signedUrl: string) {
  const internal = config.IMGPROXY_INTERNAL_URL?.replace(/\/+$/u, '')
  if (!internal) return signedUrl
  const { baseUrl } = signingMaterial()
  return signedUrl.startsWith(`${baseUrl}/`)
    ? `${internal}${signedUrl.slice(baseUrl.length)}`
    : signedUrl
}

function buildImgproxyUrl(storageKey: string, segments: string[]) {
  const { key, salt, baseUrl } = signingMaterial()
  const source = Buffer.from(`s3://${config.S3_BUCKET}/${storageKey}`).toString(
    'base64url',
  )
  const path = `/${[...segments, source].join('/')}`
  const signature = createHmac('sha256', key)
    .update(salt)
    .update(path)
    .digest('base64url')
  return `${baseUrl}/${signature}${path}`
}

/** A square, center-cropped rendition of a profile picture. */
export function avatarImageUrl(storageKey: string) {
  const size = config.AVATAR_SIZE
  return buildImgproxyUrl(storageKey, [
    resize({ type: 'fill', width: size, height: size }),
    'el:1',
    format('webp'),
  ])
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
  const mark = watermark ? watermarkSegments(watermark) : []
  const sign = (options: ImgproxyOptions = new Map()) => {
    const signed = new Map(options)
    signed.delete('wmp')
    return buildImgproxyUrl(source.storage_key, [
      ...optionSegments(signed, Boolean(watermark)),
      ...mark,
    ])
  }
  return Object.assign(sign, { watermark })
}

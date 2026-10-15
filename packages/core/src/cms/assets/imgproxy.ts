import * as z from 'zod'

import { FRACTION_PRECISION, roundFraction } from '#utils/fraction.js'

import type { WatermarkPlacement } from './watermark.js'

import { anchorSchema } from './anchor-schema.js'
import { toAnchor } from './anchor.js'

const MAX_DIMENSION = 5000

const RESIZE_TYPE = z.enum(['fit', 'fill', 'fill-down', 'force', 'auto'])

const FORMAT = z.enum(['png', 'jpg', 'webp', 'avif', 'gif', 'svg'])

const DIMENSION = z.coerce.number().int().min(0).max(MAX_DIMENSION)

const FRACTION = z.coerce.number().min(0).max(1).transform(roundFraction)

// imgproxy reads a crop extent of 1 as one pixel.
const CROP_EXTENT = z.coerce
  .number()
  .min(0)
  .max(1 - 1 / FRACTION_PRECISION)
  .transform(roundFraction)

// The keys double as the allowlist for client-supplied option strings, which
// the backend signs - capability options (raw, wm, wmu, wmt, cb, ...) must never pass.
const MODIFIERS = {
  rs: z.tuple([RESIZE_TYPE, DIMENSION.optional(), DIMENSION.optional()]),
  w: z.tuple([DIMENSION.min(1)]),
  q: z.tuple([z.coerce.number().int().min(1).max(100)]),
  f: z.tuple([FORMAT]),
  dpr: z.tuple([z.coerce.number().min(1).max(3)]),
  // The crop option carries no x/y, so its position rides on this inline
  // gravity; requiring it keeps the global one (output space) out of a
  // source-space crop.
  c: z.tuple([CROP_EXTENT, CROP_EXTENT, z.literal('fp'), FRACTION, FRACTION]),
  // Fractions only: the static gravities take pixel offsets.
  g: z.union([
    z.tuple([z.literal('sm')]),
    z.tuple([z.literal('fp'), FRACTION, FRACTION]),
  ]),
  rot: z.tuple([z.coerce.number().pipe(z.literal([90, 180, 270]))]),
  fl: z.tuple([
    z.coerce.number().int().min(0).max(1),
    z.coerce.number().int().min(0).max(1),
  ]),
  // Never reaches imgproxy: the signer reads the placement and strips the segment.
  wmp: z.union([
    z.tuple([z.literal('off')]),
    z.tuple([z.literal('on'), anchorSchema.optional()]),
    z.tuple([anchorSchema]),
  ]),
}

type ImgproxyModifier = keyof typeof MODIFIERS

export type ImgproxyResizeType = z.infer<typeof RESIZE_TYPE>

export type ImgproxyFormat = z.infer<typeof FORMAT>

export interface ImgproxyResizeOptions {
  type: ImgproxyResizeType
  width?: number
  height?: number
}

interface NormPoint {
  x: number
  y: number
}

interface NormSize {
  width: number
  height: number
}

export type ImgproxyOptions = Map<string, string>

function serialize(
  name: string,
  values: readonly (string | number | undefined)[],
) {
  return [name, ...values.map((v) => (v == null ? '' : encodeURIComponent(v)))]
    .join(':')
    .replace(/:+$/u, '')
}

function segment(
  name: ImgproxyModifier,
  values: readonly (string | number | undefined)[],
) {
  return serialize(name, MODIFIERS[name].parse(values))
}

export function resize(options: ImgproxyResizeOptions) {
  return segment('rs', [options.type, options.width, options.height])
}

/** Overrides the width of an earlier resize while keeping its type and height. */
/** A width the `w` modifier signs; anything else would fail the whole rendition set. */
export function isRenditionWidth(value: number) {
  return MODIFIERS.w.safeParse([value]).success
}

export function width(value: number) {
  return segment('w', [value])
}

export function quality(value: number) {
  return segment('q', [value])
}

/** `svg` is pass-through only: imgproxy cannot rasterize to SVG. */
export function format(value: ImgproxyFormat) {
  return segment('f', [value])
}

export function dpr(value: number) {
  return segment('dpr', [value])
}

/** Crop rectangle in source fractions, positioned by its own centre. */
export function crop(size: NormSize, center: NormPoint) {
  return segment('c', [
    size.width >= 1 ? 0 : size.width,
    size.height >= 1 ? 0 : size.height,
    'fp',
    center.x,
    center.y,
  ])
}

/** Focus-point gravity, in fractions of the cropped and rotated output. */
export function gravityFocus(point: NormPoint) {
  return segment('g', ['fp', point.x, point.y])
}

export function gravitySmart() {
  return segment('g', ['sm'])
}

export function rotate(degrees: 90 | 180 | 270) {
  return segment('rot', [degrees])
}

export function flip(horizontal: boolean, vertical: boolean) {
  return segment('fl', [horizontal ? 1 : 0, vertical ? 1 : 0])
}

const WATERMARK_STATES = { on: true, off: false } as const

function watermarkArgs({ watermark, watermarkPosition }: WatermarkPlacement) {
  if (watermark === false) return ['off']
  const position = watermarkPosition ?? undefined
  return watermark ? ['on', position] : [position]
}

/** What a placement overrides of the watermark, as a pseudo-segment the signer honours: `wmp:off`, `wmp:on`, `wmp:on:<anchor>` or `wmp:<anchor>`. Empty when it follows the asset. */
export function watermarkPlacement(placement: WatermarkPlacement) {
  const args = watermarkArgs(placement)
  return args[0] === undefined ? '' : segment('wmp', args)
}

/** The override of a parsed `wmp` segment; the signer must drop the segment before signing. */
export function readWatermarkPlacement(options: ImgproxyOptions) {
  const [, first = '', second] = options.get('wmp')?.split(':') ?? []
  if (!Object.hasOwn(WATERMARK_STATES, first)) {
    return { watermarkPosition: toAnchor(first) }
  }
  return {
    watermark: WATERMARK_STATES[first as keyof typeof WATERMARK_STATES],
    watermarkPosition: toAnchor(second),
  }
}

/** Fluent imgproxy options builder; `build()` output is a valid {@link ImageTransformInput}. */
export class ImgproxyTransform {
  readonly modifiers: ImgproxyOptions = new Map()

  #set(name: ImgproxyModifier, value: string) {
    this.modifiers.set(name, value)
    return this
  }

  resize(options: ImgproxyResizeOptions) {
    return this.#set('rs', resize(options))
  }

  width(value: number) {
    return this.#set('w', width(value))
  }

  quality(value: number) {
    return this.#set('q', quality(value))
  }

  format(value: ImgproxyFormat) {
    return this.#set('f', format(value))
  }

  dpr(value: number) {
    return this.#set('dpr', dpr(value))
  }

  build() {
    return [...this.modifiers.values()].join('/')
  }
}

export function imgproxyTransform() {
  return new ImgproxyTransform()
}

const MAX_OPTIONS_LENGTH = 256

/** Null for unknown modifiers, invalid arguments, or oversized input; segments are re-serialized canonically. */
export function parseImgproxyOptions(raw: string) {
  if (raw.length > MAX_OPTIONS_LENGTH) return null
  const options: ImgproxyOptions = new Map()
  if (raw === '') return options
  for (const part of raw.split('/')) {
    const [name = '', ...args] = part.split(':')
    if (!Object.hasOwn(MODIFIERS, name)) return null
    const modifier = name as ImgproxyModifier
    const parsed = MODIFIERS[modifier].safeParse(args)
    if (!parsed.success) return null
    options.set(modifier, serialize(modifier, parsed.data))
  }
  return options
}

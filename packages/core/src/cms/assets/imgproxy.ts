import { z } from 'zod'

const MAX_DIMENSION = 5000

const RESIZE_TYPE = z.enum(['fit', 'fill', 'fill-down', 'force', 'auto'])

const FORMAT = z.enum(['png', 'jpg', 'webp', 'avif', 'gif', 'svg'])

const DIMENSION = z.coerce.number().int().min(0).max(MAX_DIMENSION)

// The keys double as the allowlist for client-supplied option strings, which
// the backend signs — capability options (raw, watermark_url, …) must never pass.
const MODIFIERS = {
  rs: z.tuple([RESIZE_TYPE, DIMENSION.optional(), DIMENSION.optional()]),
  w: z.tuple([DIMENSION.min(1)]),
  q: z.tuple([z.coerce.number().int().min(1).max(100)]),
  f: z.tuple([FORMAT]),
  dpr: z.tuple([z.coerce.number().min(1).max(3)]),
}

type ImgproxyModifier = keyof typeof MODIFIERS

export type ImgproxyResizeType = z.infer<typeof RESIZE_TYPE>

export type ImgproxyFormat = z.infer<typeof FORMAT>

export interface ImgproxyResizeOptions {
  type: ImgproxyResizeType
  width?: number
  height?: number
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
export function width(value: number) {
  return segment('w', [value])
}

export function quality(value: number) {
  return segment('q', [value])
}

/** `svg` is pass-through only — imgproxy cannot rasterize to SVG. */
export function format(value: ImgproxyFormat) {
  return segment('f', [value])
}

export function dpr(value: number) {
  return segment('dpr', [value])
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

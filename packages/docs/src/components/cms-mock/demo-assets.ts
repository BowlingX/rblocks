import {
  type Anchor,
  ANCHORS,
  type AssetWatermarkConfig,
} from '@rblocks/core/cms/assets'
import { anchorPoint } from '@rblocks/core/internal/cms/assets/anchor.js'
import { clamp } from '@rblocks/core/internal/ui/canvas/geometry.js'
import {
  type Rotation,
  displaySize,
} from '@rblocks/core/internal/ui/image-editor/image-transform.js'

import { EVENT_IMAGES } from './event-assets'

export interface DemoFile {
  id: string
  name: string
  filename: string
  sizeBytes: string
}

export interface DemoVideo extends DemoFile {
  width: number
  height: number
  durationSeconds: number
}

export interface DemoImage extends DemoFile {
  width: number
  height: number
  colors: [string, string]
  watermark: boolean
  watermarkPosition: Anchor | null
  /** Drawn over the colors in place of the circle, as SVG in white. */
  artwork?: string
}

export const DEMO_WATERMARK_CONFIG: AssetWatermarkConfig = {
  enabled: true,
  position: 'sw',
  positions: ANCHORS,
}

export const DEMO_THUMBHASH = '1QcSHQRnh493V4dIh4eXh1h4kJUI'

export const MARKETING_FOLDER_ID = 'f0000000-0000-4000-8000-00000000000f'

/** Blocks that climb to the top right and leave the bottom left calm, on a 1600 x 1200 image. */
function climbingBlocks() {
  const size = 168
  const gap = 18
  const opacities = [0.1, 0.24, 0.14, 0.42, 0.18, 0.08, 0.3]
  return Array.from({ length: 6 }, (_row, row) =>
    Array.from({ length: 6 - row }, (_step, step) => {
      const column = row + step
      const opacity = opacities[(column * 3 + row * 5) % opacities.length]
      return `<rect x="${520 + column * (size + gap)}" y="${row * (size + gap) - 60}" width="${size}" height="${size}" rx="26" opacity="${opacity}"/>`
    }).join(''),
  ).join('')
}

export const HERO_BACKGROUND: DemoImage = {
  id: '10000000-0000-4000-8000-000000000006',
  name: 'Blocks',
  filename: 'blocks.jpg',
  sizeBytes: '1048576',
  width: 1600,
  height: 1200,
  colors: ['#4d7c0f', '#132a13'],
  artwork: climbingBlocks(),
  watermark: false,
  watermarkPosition: null,
}

export const DEMO_IMAGES: DemoImage[] = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    name: 'Sunset',
    filename: 'sunset.jpg',
    sizeBytes: '1048576',
    width: 1600,
    height: 1200,
    colors: ['#f97316', '#db2777'],
    watermark: true,
    watermarkPosition: null,
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    name: 'Harbor',
    filename: 'harbor.jpg',
    sizeBytes: '1048576',
    width: 1600,
    height: 1067,
    colors: ['#0ea5e9', '#14b8a6'],
    watermark: false,
    watermarkPosition: null,
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    name: 'Forest trail',
    filename: 'forest-trail.jpg',
    sizeBytes: '1048576',
    width: 1200,
    height: 1600,
    colors: ['#16a34a', '#365314'],
    watermark: false,
    watermarkPosition: null,
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    name: 'Hero banner',
    filename: 'hero.jpg',
    sizeBytes: '1048576',
    width: 2400,
    height: 1000,
    colors: ['#6366f1', '#a21caf'],
    watermark: true,
    watermarkPosition: 'nw',
  },
  HERO_BACKGROUND,
]

export const DEMO_VIDEO: DemoVideo = {
  id: '10000000-0000-4000-8000-000000000005',
  name: 'Product teaser',
  filename: 'teaser.mp4',
  width: 1920,
  height: 1080,
  sizeBytes: '10485760',
  durationSeconds: 42,
}

const AI_BADGE_SIZE = 566.93

const AI_BADGE = [
  '<circle cx="283.47" cy="283.47" r="182.75" fill="#fff"/>',
  '<path fill="#1d1d1b" d="M170.79 353.74c-2.3 0-4.23-1.93-4.23-4.23 0-.67.07-1.27.2-1.81l47.34-129.32c.4-1.48 1.24-2.79 2.52-3.93 1.27-1.14 3.05-1.71 5.34-1.71h29.81c2.28 0 4.06.57 5.34 1.71 1.27 1.14 2.11 2.45 2.52 3.93l47.14 129.32c.27.54.4 1.14.4 1.81 0 2.3-1.93 4.23-4.43 4.23h-24.78c-2.01 0-3.52-.5-4.53-1.51-1.01-1.01-1.65-1.91-1.91-2.72l-7.86-20.55h-53.78l-7.65 20.55c-.27.81-.88 1.71-1.81 2.72-.94 1.01-2.55 1.51-4.83 1.51ZM218.13 299.96h37.47l-18.93-53.18Z"/>',
  '<path fill="#1d1d1b" d="M328.11 353.74c-2.9 0-5.04-2.15-5.04-5.04v-130.93c0-2.89 2.15-5.04 5.04-5.04h26.99c2.89 0 5.04 2.15 5.04 5.04v130.93c0 2.89-2.15 5.04-5.04 5.04Z"/>',
].join('')

interface Point {
  x: number
  y: number
}

interface Frame extends Point {
  width: number
  height: number
}

/** The imgproxy options the demo proxy honours. */
export interface DemoRendition {
  crop?: { width: number; height: number; center: Point } | null
  rotate: Rotation
  flipH: boolean
  flipV: boolean
  aspect?: number | null
  focus?: Point
  watermark?: Anchor | null
}

const CENTER = { x: 0.5, y: 0.5 }

function centeredFrame(
  width: number,
  height: number,
  bounds: { width: number; height: number },
  center: Point = CENTER,
): Frame {
  return {
    x: clamp(center.x * bounds.width - width / 2, 0, bounds.width - width),
    y: clamp(center.y * bounds.height - height / 2, 0, bounds.height - height),
    width,
    height,
  }
}

const ROTATIONS: Record<Rotation, (box: Frame) => string> = {
  0: () => '',
  90: (box) => `translate(${box.height} 0) rotate(90)`,
  180: (box) => `translate(${box.width} ${box.height}) rotate(180)`,
  270: (box) => `translate(0 ${box.width}) rotate(270)`,
}

const UNEDITED: DemoRendition = { rotate: 0, flipH: false, flipV: false }

function cropBox(image: DemoImage, crop: DemoRendition['crop']) {
  if (!crop) return { x: 0, y: 0, width: image.width, height: image.height }
  return centeredFrame(
    crop.width * image.width,
    crop.height * image.height,
    image,
    crop.center,
  )
}

function mirror(flip: boolean) {
  return flip ? -1 : 1
}

/** Transform that crops, rotates and flips the image into its own origin. */
function orient(box: Frame, { rotate, flipH, flipV }: DemoRendition) {
  const { width, height } = displaySize(box, rotate)
  const scaleX = mirror(flipH)
  const scaleY = mirror(flipV)
  const flip = `translate(${(width * (1 - scaleX)) / 2} ${(height * (1 - scaleY)) / 2}) scale(${scaleX} ${scaleY})`
  const transform = `${flip} ${ROTATIONS[rotate](box)} translate(${-box.x} ${-box.y})`
  return { width, height, transform }
}

function fillFrame(
  bounds: { width: number; height: number },
  { aspect, focus }: DemoRendition,
) {
  if (!aspect) return { x: 0, y: 0, ...bounds }
  const width = Math.min(bounds.width, bounds.height * aspect)
  return centeredFrame(width, width / aspect, bounds, focus)
}

const WATERMARK_SCALE = 0.1

const WATERMARK_OFFSET = 0.02

const WATERMARK_OPACITY = 0.5

function watermarkSvg(frame: Frame, position: Anchor) {
  const size = frame.width * WATERMARK_SCALE
  const insetX = frame.width * WATERMARK_OFFSET
  const insetY = frame.height * WATERMARK_OFFSET
  const anchor = anchorPoint(position)
  const x = frame.x + insetX + anchor.x * (frame.width - size - 2 * insetX)
  const y = frame.y + insetY + anchor.y * (frame.height - size - 2 * insetY)
  return `<g opacity="${WATERMARK_OPACITY}" transform="translate(${x} ${y}) scale(${size / AI_BADGE_SIZE})">${AI_BADGE}</g>`
}

function circleSvg({ width, height }: DemoImage) {
  const radius = Math.min(width, height) * 0.16
  return `<circle cx="${width * 0.75}" cy="${height * 0.3}" r="${radius}" fill="#fff" opacity="0.3"/>`
}

/** The demo image as SVG, rendered like imgproxy. */
export function demoImageSvg(image: DemoImage, rendition: DemoRendition) {
  const [from, to] = image.colors
  const oriented = orient(cropBox(image, rendition.crop), rendition)
  const frame = fillFrame(oriented, rendition)
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${frame.width}" height="${frame.height}" viewBox="${frame.x} ${frame.y} ${frame.width} ${frame.height}">`,
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
    `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>`,
    '</linearGradient></defs>',
    `<g transform="${oriented.transform}">`,
    `<rect width="${image.width}" height="${image.height}" fill="url(#g)"/>`,
    image.artwork ? `<g fill="#fff">${image.artwork}</g>` : circleSvg(image),
    '</g>',
    rendition.watermark ? watermarkSvg(frame, rendition.watermark) : '',
    '</svg>',
  ].join('')
}

export function demoImageDataUrl(image: DemoImage) {
  return `data:image/svg+xml,${encodeURIComponent(demoImageSvg(image, UNEDITED))}`
}

export function findDemoImage(id: string) {
  return (
    [...DEMO_IMAGES, ...EVENT_IMAGES].find((image) => image.id === id) ?? null
  )
}

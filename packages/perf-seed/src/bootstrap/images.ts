import type { Faker } from '@faker-js/faker'

import { type AssetMimeType, ASSET_MIME_TYPES } from '@rblocks/core/cms/assets'
import { slugify } from '@rblocks/core/internal/editor/create-node/slugify.js'
import sharp from 'sharp'

import { times } from '#arrays.js'

export interface SampleFile {
  name: string
  filename: string
  contentType: AssetMimeType
  bytes: Buffer
  alt: string
  tags: string[]
}

interface Scene {
  name: string
  sky: [string, string]
  sun: string
  land: string
  sea: string
  tags: string[]
}

const SCENES: Scene[] = [
  {
    name: 'Caldera sunset',
    sky: ['#264653', '#f4a261'],
    sun: '#ffd166',
    land: '#3d2c2e',
    sea: '#1d3557',
    tags: ['santorini', 'sunset'],
  },
  {
    name: 'Elounda morning',
    sky: ['#90e0ef', '#caf0f8'],
    sun: '#fff3b0',
    land: '#6a994e',
    sea: '#0077b6',
    tags: ['crete', 'beach'],
  },
  {
    name: 'Mykonos harbour',
    sky: ['#48cae4', '#ade8f4'],
    sun: '#ffffff',
    land: '#e9ecef',
    sea: '#023e8a',
    tags: ['mykonos', 'harbour'],
  },
  {
    name: 'Rhodes old town',
    sky: ['#ffb4a2', '#ffe5d9'],
    sun: '#ff6d00',
    land: '#b08968',
    sea: '#457b9d',
    tags: ['rhodes', 'culture'],
  },
  {
    name: 'Corfu olive grove',
    sky: ['#a8dadc', '#f1faee'],
    sun: '#ffd60a',
    land: '#606c38',
    sea: '#1d3557',
    tags: ['corfu', 'nature'],
  },
  {
    name: 'Naxos dunes',
    sky: ['#ffcad4', '#f4acb7'],
    sun: '#fb8500',
    land: '#ddb892',
    sea: '#219ebc',
    tags: ['naxos', 'beach'],
  },
  {
    name: 'Hydra night',
    sky: ['#03045e', '#7209b7'],
    sun: '#f8f9fa',
    land: '#14213d',
    sea: '#000814',
    tags: ['hydra', 'night'],
  },
  {
    name: 'Chania lighthouse',
    sky: ['#ffafcc', '#bde0fe'],
    sun: '#ffc8dd',
    land: '#cdb4db',
    sea: '#0096c7',
    tags: ['crete', 'harbour'],
  },
  {
    name: 'Lindos acropolis',
    sky: ['#f77f00', '#fcbf49'],
    sun: '#eae2b7',
    land: '#d62828',
    sea: '#003049',
    tags: ['rhodes', 'sunset'],
  },
  {
    name: 'Spa terrace',
    sky: ['#e9f5db', '#cfe1b9'],
    sun: '#fefae0',
    land: '#718355',
    sea: '#87986a',
    tags: ['spa', 'wellness'],
  },
]

const FRAMES = [
  [2400, 1350],
  [1600, 1200],
  [2000, 2000],
  [1500, 2000],
  [3360, 1440],
  [2400, 1200],
  [4000, 2250],
] as const

type Image = ReturnType<typeof sharp>

const FORMATS = {
  jpeg: {
    mime: 'image/jpeg',
    encode: (image: Image) => image.jpeg({ quality: 82 }).toBuffer(),
  },
  png: { mime: 'image/png', encode: (image: Image) => image.png().toBuffer() },
  webp: {
    mime: 'image/webp',
    encode: (image: Image) => image.webp({ quality: 80 }).toBuffer(),
  },
  avif: {
    mime: 'image/avif',
    encode: (image: Image) => image.avif({ quality: 55, effort: 2 }).toBuffer(),
  },
  gif: { mime: 'image/gif', encode: (image: Image) => image.gif().toBuffer() },
} satisfies Record<
  string,
  { mime: AssetMimeType; encode: (image: Image) => Promise<Buffer> }
>

const RASTER_FORMATS: (keyof typeof FORMATS)[] = [
  'jpeg',
  'jpeg',
  'webp',
  'jpeg',
  'png',
  'webp',
  'avif',
  'jpeg',
  'gif',
  'webp',
]

function hills(width: number, horizon: number, faker: Faker) {
  const points = Array.from({ length: 7 }, (_, i) => {
    const x = Math.round((width / 6) * i)
    const y = Math.round(
      horizon - faker.number.int({ min: 10, max: 120 }) * (horizon / 600),
    )
    return `${x},${y}`
  })
  return `0,${horizon} ${points.join(' ')} ${width},${horizon}`
}

function sceneSvg(scene: Scene, width: number, height: number, faker: Faker) {
  const horizon = Math.round(height * (0.5 + faker.number.float() * 0.2))
  const radius = Math.round(
    Math.min(width, height) * (0.05 + faker.number.float() * 0.06),
  )
  const sunX = Math.round(width * (0.15 + faker.number.float() * 0.7))
  const sunY = Math.round(horizon * (0.35 + faker.number.float() * 0.4))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${scene.sky[0]}"/><stop offset="1" stop-color="${scene.sky[1]}"/></linearGradient></defs>
  <rect width="${width}" height="${height}" fill="url(#sky)"/>
  <circle cx="${sunX}" cy="${sunY}" r="${radius}" fill="${scene.sun}"/>
  <polygon points="${hills(width, horizon, faker)}" fill="${scene.land}"/>
  <rect y="${horizon}" width="${width}" height="${height - horizon}" fill="${scene.sea}"/>
</svg>`
}

async function raster(index: number, faker: Faker): Promise<SampleFile> {
  const scene = SCENES[index % SCENES.length]!
  const [width, height] = FRAMES[index % FRAMES.length]!
  const { mime, encode } =
    FORMATS[RASTER_FORMATS[index % RASTER_FORMATS.length]!]
  const svg = sceneSvg(scene, width, height, faker)
  return {
    name: `${scene.name} ${Math.floor(index / SCENES.length) + 1}`,
    filename: `${slugify(scene.name)}-${index + 1}.${ASSET_MIME_TYPES[mime].extension}`,
    contentType: mime,
    bytes: await encode(sharp(Buffer.from(svg))),
    alt: `${scene.name} over the Aegean`,
    tags: scene.tags,
  }
}

function logo(): SampleFile {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="80" viewBox="0 0 240 80">
  <circle cx="40" cy="40" r="28" fill="#0077b6"/>
  <path d="M18 48 Q40 28 62 48" stroke="#ffd166" stroke-width="6" fill="none"/>
  <text x="80" y="50" font-family="Helvetica, Arial, sans-serif" font-size="28" fill="#023e8a">Adonis</text>
</svg>`
  return {
    name: 'Adonis logo',
    filename: 'adonis-logo.svg',
    contentType: 'image/svg+xml',
    bytes: Buffer.from(svg),
    alt: 'Adonis Hotels logo',
    tags: ['brand'],
  }
}

/** A one-page PDF with correct cross-reference offsets. */
function factSheet(): SampleFile {
  const text = 'BT /F1 24 Tf 72 760 Td (Adonis Hotels - Fact sheet) Tj ET'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let body = '%PDF-1.4\n'
  const offsets = objects.map((object, i) => {
    const offset = body.length
    body += `${i + 1} 0 obj\n${object}\nendobj\n`
    return offset
  })
  const xref = body.length
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  body += offsets
    .map((o) => `${String(o).padStart(10, '0')} 00000 n \n`)
    .join('')
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return {
    name: 'Fact sheet',
    filename: 'fact-sheet.pdf',
    contentType: 'application/pdf',
    bytes: Buffer.from(body, 'latin1'),
    alt: '',
    tags: ['press'],
  }
}

/** Travel-themed originals in every raster format and common aspect ratio, plus a logo and a PDF. */
export async function sampleFiles(count: number, faker: Faker) {
  const rasters = await Promise.all(times(count, (i) => raster(i, faker)))
  return [...rasters, logo(), factSheet()]
}

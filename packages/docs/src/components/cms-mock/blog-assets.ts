import type { DemoFile, DemoImage, DemoVideo } from './demo-assets'

function bars(heights: readonly number[]) {
  return heights
    .map(
      (height, index) =>
        `<rect x="${330 + index * 160}" y="${800 - height}" width="110" height="${height}" rx="16"/>`,
    )
    .join('')
}

function cells(rows: number, columns: number) {
  return Array.from({ length: rows * columns }, (_, index) => {
    const row = Math.floor(index / columns)
    const x = 300 + (index % columns) * 255
    return `<rect x="${x}" y="${250 + row * 118}" width="235" height="98" rx="14" opacity="${row === 0 ? 1 : 0.45}"/>`
  }).join('')
}

/** Drawings on a 1600 x 1067 image. */
const artwork = {
  forms: [
    '<g opacity="0.45">',
    '<rect x="400" y="260" width="800" height="130" rx="28"/>',
    '<rect x="400" y="430" width="800" height="130" rx="28"/>',
    '</g>',
    '<rect x="400" y="620" width="340" height="150" rx="75"/>',
    '<path d="M500 695l45 45 95-95" fill="none" stroke="#db2777" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>',
  ].join(''),
  tables: cells(5, 4),
  maps: [
    '<g fill="none" stroke="#fff" opacity="0.45">',
    '<path d="M-40 760C300 560 480 980 820 700S1300 420 1660 560" stroke-width="110"/>',
    '<path d="M380-40L620 1107M1180-40L960 1107M-40 330L1660 210" stroke-width="22"/>',
    '</g>',
    '<path d="M800 240a165 165 0 0 1 165 165c0 120-165 290-165 290S635 525 635 405a165 165 0 0 1 165-165Zm0 105a60 60 0 1 0 0 120 60 60 0 0 0 0-120Z" fill-rule="evenodd"/>',
  ].join(''),
  charts: [
    `<g opacity="0.45">${bars([180, 300, 250, 400, 350, 520])}</g>`,
    '<path d="M385 520L545 400L705 450L865 300L1025 340L1185 180" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>',
  ].join(''),
  schemas: [
    '<g fill="none" stroke="#fff" stroke-width="44" stroke-linecap="round" stroke-linejoin="round">',
    '<path d="M540 230c-95 0-120 45-120 125v75c0 65-35 103-100 103 65 0 100 38 100 103v75c0 80 25 125 120 125"/>',
    '<path d="M1060 230c95 0 120 45 120 125v75c0 65 35 103 100 103-65 0-100 38-100 103v75c0 80-25 125-120 125"/>',
    '</g>',
    '<rect x="590" y="350" width="420" height="86" rx="43"/>',
    '<g opacity="0.45">',
    '<rect x="590" y="490" width="290" height="86" rx="43"/>',
    '<rect x="590" y="630" width="360" height="86" rx="43"/>',
    '</g>',
  ].join(''),
  blocks: [
    '<rect x="470" y="550" width="310" height="310" rx="36" opacity="0.45"/>',
    '<rect x="820" y="550" width="310" height="310" rx="36"/>',
    '<rect x="645" y="200" width="310" height="310" rx="36" opacity="0.7"/>',
  ].join(''),
}

export const BLOG_FOLDER_ID = 'f0000000-0000-4000-8000-00000000000e'

const blogAssetId = (index: number) =>
  `11000000-0000-4000-8000-${String(index).padStart(12, '0')}`

function blogImage(
  index: number,
  motif: keyof typeof artwork,
  colors: DemoImage['colors'],
): DemoImage {
  return {
    id: blogAssetId(index),
    name: motif.charAt(0).toUpperCase() + motif.slice(1),
    filename: `${motif}.jpg`,
    sizeBytes: String(700_000 + index * 137_000),
    width: 1600,
    height: 1067,
    colors,
    artwork: artwork[motif],
    watermark: false,
    watermarkPosition: null,
  }
}

export const BLOG_IMAGES: DemoImage[] = [
  blogImage(1, 'forms', ['#f97316', '#db2777']),
  blogImage(2, 'tables', ['#0ea5e9', '#14b8a6']),
  blogImage(3, 'maps', ['#16a34a', '#365314']),
  blogImage(4, 'charts', ['#6366f1', '#a21caf']),
  blogImage(5, 'schemas', ['#f59e0b', '#b45309']),
  blogImage(6, 'blocks', ['#0f766e', '#1e3a8a']),
]

export const BLOG_VIDEO: DemoVideo = {
  id: blogAssetId(7),
  name: 'Walkthrough',
  filename: 'walkthrough.mp4',
  sizeBytes: '18874368',
  width: 1920,
  height: 1080,
  durationSeconds: 34,
}

export const BLOG_FILE: DemoFile = {
  id: blogAssetId(8),
  name: 'Editorial guide',
  filename: 'editorial-guide.pdf',
  sizeBytes: '412672',
}

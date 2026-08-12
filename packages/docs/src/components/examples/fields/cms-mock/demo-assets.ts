export interface DemoImage {
  id: string
  name: string
  filename: string
  width: number
  height: number
  colors: [string, string]
}

export const DEMO_THUMBHASH = '1QcSHQRnh493V4dIh4eXh1h4kJUI'

export const MARKETING_FOLDER_ID = 'f0000000-0000-4000-8000-00000000000f'

export const DEMO_IMAGES: DemoImage[] = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    name: 'Sunset',
    filename: 'sunset.jpg',
    width: 1600,
    height: 1200,
    colors: ['#f97316', '#db2777'],
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    name: 'Harbor',
    filename: 'harbor.jpg',
    width: 1600,
    height: 1067,
    colors: ['#0ea5e9', '#14b8a6'],
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    name: 'Forest trail',
    filename: 'forest-trail.jpg',
    width: 1200,
    height: 1600,
    colors: ['#16a34a', '#365314'],
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    name: 'Hero banner',
    filename: 'hero.jpg',
    width: 2400,
    height: 1000,
    colors: ['#6366f1', '#a21caf'],
  },
]

export const DEMO_VIDEO = {
  id: '10000000-0000-4000-8000-000000000005',
  name: 'Product teaser',
  filename: 'teaser.mp4',
  width: 1920,
  height: 1080,
}

export function demoImageSvg(image: DemoImage) {
  const [from, to] = image.colors
  const radius = Math.min(image.width, image.height) * 0.16
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${image.width}" height="${image.height}" viewBox="0 0 ${image.width} ${image.height}">`,
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
    `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>`,
    '</linearGradient></defs>',
    `<rect width="${image.width}" height="${image.height}" fill="url(#g)"/>`,
    `<circle cx="${image.width * 0.75}" cy="${image.height * 0.3}" r="${radius}" fill="#ffffff" opacity="0.3"/>`,
    '</svg>',
  ].join('')
}

export function demoImageDataUrl(image: DemoImage) {
  return `data:image/svg+xml,${encodeURIComponent(demoImageSvg(image))}`
}

export function findDemoImage(id: string) {
  return DEMO_IMAGES.find((image) => image.id === id) ?? null
}

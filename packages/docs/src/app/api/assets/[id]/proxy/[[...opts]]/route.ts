import {
  demoImageSvg,
  findDemoImage,
} from '@/components/examples/fields/cms-mock/demo-assets'

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; opts?: string[] }> },
) {
  const { id } = await context.params
  const image = findDemoImage(id)
  if (!image) return new Response('Not found', { status: 404 })
  return new Response(demoImageSvg(image), {
    headers: {
      'content-type': 'image/svg+xml',
      'cache-control': 'public, max-age=31536000, immutable',
    },
  })
}

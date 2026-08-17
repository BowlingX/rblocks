import { notFound } from 'next/navigation'

import {
  getLLMText,
  markdownSlugs,
  pageSlugsFromMarkdown,
  source,
} from '@/lib/source'

export const revalidate = false

export async function GET(
  _req: Request,
  { params }: RouteContext<'/llms.mdx/[[...slug]]'>,
) {
  const { slug } = await params
  const pageSlugs = pageSlugsFromMarkdown(slug ?? [])
  const page = pageSlugs ? source.getPage(pageSlugs) : undefined
  if (!page) notFound()

  return new Response(await getLLMText(page), {
    headers: {
      'Content-Type': 'text/markdown',
    },
  })
}

export function generateStaticParams() {
  return source.getPages().map((page) => ({ slug: markdownSlugs(page) }))
}

import { siteUrl } from '@/lib/site'
import { source } from '@/lib/source'

export const revalidate = false

export function GET() {
  const lines: string[] = ['# Documentation', '']
  for (const page of source.getPages()) {
    lines.push(
      `- [${page.data.title}](${siteUrl}${page.url}): ${page.data.description}`,
    )
  }
  return new Response(lines.join('\n'))
}

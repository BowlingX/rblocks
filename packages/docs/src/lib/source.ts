import { type InferPageType, loader } from 'fumadocs-core/source'
import { lucideIconsPlugin } from 'fumadocs-core/source/plugins/lucide-icons'
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema'
import { defineDocs } from 'fumadocs-mdx/macro'

import { basePath, siteUrl } from './site'

const docs = defineDocs({
  dir: 'content/docs',
  docs: { schema: pageSchema },
  meta: { schema: metaSchema },
})

export const source = loader({
  baseUrl: '/docs',
  source: docs.toFumadocsSource(),
  plugins: [lucideIconsPlugin()],
})

const MARKDOWN_EXT = '.md'
const ROOT_MARKDOWN_SLUG = 'index'

function replaceLast(slugs: string[], last: string) {
  return [...slugs.slice(0, -1), last]
}

export function markdownSlugs(page: InferPageType<typeof source>) {
  const slugs = page.slugs.length > 0 ? page.slugs : [ROOT_MARKDOWN_SLUG]
  return replaceLast(slugs, `${slugs.at(-1)}${MARKDOWN_EXT}`)
}

export function pageSlugsFromMarkdown(slugs: string[]) {
  const last = slugs.at(-1)
  if (!last?.endsWith(MARKDOWN_EXT)) return null
  const pageSlugs = replaceLast(slugs, last.slice(0, -MARKDOWN_EXT.length))
  const isRoot = pageSlugs.length === 1 && pageSlugs[0] === ROOT_MARKDOWN_SLUG
  return isRoot ? [] : pageSlugs
}

export function getPageUrl(page: InferPageType<typeof source>) {
  return `${siteUrl}${page.url}`
}

export function getMarkdownUrl(page: InferPageType<typeof source>) {
  return `${basePath}/llms.mdx/${markdownSlugs(page).join('/')}`
}

export function getPageImage(page: InferPageType<typeof source>) {
  const segments = [...page.slugs, 'image.webp']

  return {
    segments,
    url: `/og/docs/${segments.join('/')}`,
  }
}

export async function getLLMText(page: InferPageType<typeof source>) {
  const processed = await page.data.getText('processed')

  return `# ${page.data.title}

${processed}`
}

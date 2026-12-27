import type { Metadata } from 'next'

import {
  DocsBody,
  DocsDescription,
  DocsPage,
  type DocsPageProps,
  DocsTitle,
} from 'fumadocs-ui/layouts/docs/page'
import { createRelativeLink } from 'fumadocs-ui/mdx'
import { notFound } from 'next/navigation'

import { LLMCopyButton, ViewOptions } from '@/components/ai/page-actions'
import { SiteFooter } from '@/components/site-footer'
import { fieldPageTitle, pageMetadata } from '@/lib/metadata'
import { gitConfig, githubUrl } from '@/lib/site'
import { getMarkdownUrl, getPageImage, getPageUrl, source } from '@/lib/source'
import { getMDXComponents } from '@/mdx-components'

const FIELD_PAGES = '/docs/schema/fields/'

const tocStyle: Partial<DocsPageProps['tableOfContent']> = { style: 'clerk' }

const footer: DocsPageProps['footer'] = { children: <SiteFooter /> }

export default async function Page(props: PageProps<'/docs/[[...slug]]'>) {
  const params = await props.params
  const page = source.getPage(params.slug)
  if (!page) notFound()

  const { body: MDX, toc } = await page.data.load()
  const markdownUrl = getMarkdownUrl(page)

  return (
    <DocsPage
      tableOfContent={tocStyle}
      toc={toc}
      full={page.data.full}
      footer={footer}
    >
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription className="mb-0">
        {page.data.description}
      </DocsDescription>
      <div className="flex flex-row items-center gap-2 border-b pb-6">
        <LLMCopyButton markdownUrl={markdownUrl} />
        <ViewOptions
          pageUrl={getPageUrl(page)}
          markdownUrl={markdownUrl}
          githubUrl={`${githubUrl}/blob/${gitConfig.branch}/packages/docs/content/docs/${page.path}`}
        />
      </div>
      <DocsBody>
        <MDX
          components={getMDXComponents({
            // this allows you to link to other pages with relative file paths
            a: createRelativeLink(source, page),
          })}
        />
      </DocsBody>
    </DocsPage>
  )
}

export function generateStaticParams() {
  return source.generateParams()
}

export async function generateMetadata(
  props: PageProps<'/docs/[[...slug]]'>,
): Promise<Metadata> {
  const params = await props.params
  const page = source.getPage(params.slug)
  if (!page) notFound()

  return pageMetadata({
    title: page.url.startsWith(FIELD_PAGES)
      ? fieldPageTitle(page.data.title)
      : page.data.title,
    description: page.data.description,
    path: page.url,
    image: getPageImage(page).url,
  })
}

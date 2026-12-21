import type { Metadata } from 'next'

import { Package } from 'lucide-react'
import { notFound } from 'next/navigation'
import { join } from 'node:path'

import { ActionMenu } from '@/components/action-menu'
import { ChangelogPagination, ChangelogTimeline } from '@/components/changelog'
import { changelogPages } from '@/lib/changelog'
import { readReleases } from '@/lib/release-files'

const pages = changelogPages(
  readReleases(join(process.cwd(), 'content/releases')).map(({ data }) => data),
)

type Props = PageProps<'/changelog/[[...slug]]'>

export function generateStaticParams() {
  return pages.map(({ slug }) => ({ slug }))
}

async function getPage({ params }: Props) {
  const { slug = [] } = await params
  return (
    pages.find((page) => page.slug.join('/') === slug.join('/')) ?? notFound()
  )
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { name, label, page } = await getPage(props)
  const title = name ? `${label} changelog` : 'Changelog'
  return {
    title: page ? `${title} · Page ${page}` : title,
    description:
      'New features and fixes in each rblocks release, grouped by package.',
  }
}

function packageFilters(name: string) {
  return pages
    .filter((item) => !item.page)
    .map((item) => ({
      title: item.label,
      href: item.href,
      current: item.name === name,
    }))
}

export default async function Changelog(props: Props) {
  const { entries, name, label, newer, older } = await getPage(props)
  return (
    <div className="mx-auto w-full max-w-[900px] px-4 py-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Changelog
        </h1>
        <ActionMenu
          label={label}
          icon={<Package className="size-3.5 text-fd-muted-foreground" />}
          align="end"
          links={packageFilters(name)}
        />
      </div>
      <ChangelogTimeline entries={entries} filtered={Boolean(name)} />
      <ChangelogPagination newer={newer} older={older} />
    </div>
  )
}

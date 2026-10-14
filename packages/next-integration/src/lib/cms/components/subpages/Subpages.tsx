import { documentLink } from '@rblocks/core/fields'
import Link from 'next/link'

import type { SubpagesProps } from '@/lib/cms/schemas/subpages.schema'

import { hrefOf } from '@/lib/cms/routing'

import { usePaddingStyle } from '../use-padding-style'

type Subpage = NonNullable<SubpagesProps['pages']['data']>['items'][number]

function SubpageCard({ page }: { page: Subpage }) {
  return (
    <Link
      href={hrefOf(documentLink(page))}
      className="group flex h-full flex-col gap-2 border border-navy/10 p-6 hover:border-navy/30"
    >
      <span className="font-display text-xl text-navy group-hover:underline">
        {page.name}
      </span>
      {page.data.description ? (
        <span className="text-sm text-navy/70">{page.data.description}</span>
      ) : null}
    </Link>
  )
}

export function Subpages({
  title,
  pages,
  paddingTop,
  paddingBottom,
}: SubpagesProps) {
  const paddingStyle = usePaddingStyle(paddingTop, paddingBottom)
  const items = pages.data?.items ?? []
  if (items.length === 0) return null

  return (
    <section className="bg-white" style={paddingStyle}>
      <div className="mx-auto max-w-7xl px-8">
        {title}
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((page) => (
            <li key={page.id}>
              <SubpageCard page={page} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

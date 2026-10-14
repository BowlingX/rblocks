import { documentLink } from '@rblocks/core/fields'
import Link from 'next/link'

import { pageBreadcrumb } from '@/lib/cms/documents/breadcrumb'
import { hrefOf } from '@/lib/cms/routing'

import { blogKickerClassName } from '../blog-posts/BlogPostCard'

const labelOf = (page: { name: string; tree: { slugPath: string } }) =>
  page.name || page.tree.slugPath.split('/').at(-1)

export async function Breadcrumb({
  segments,
}: {
  segments: Promise<string[]>
}) {
  const page = await pageBreadcrumb(await segments)
  if (!page || page.ancestors.length === 0) return null
  return (
    <nav
      aria-label="Breadcrumb"
      className={`mx-auto max-w-7xl px-8 pt-8 ${blogKickerClassName}`}
    >
      <ol className="flex flex-wrap gap-2">
        {page.ancestors.map((ancestor) => (
          <li key={ancestor.id} className="flex gap-2">
            <Link href={hrefOf(documentLink(ancestor))}>
              {labelOf(ancestor)}
            </Link>
            <span aria-hidden="true">/</span>
          </li>
        ))}
        <li aria-current="page">{labelOf(page)}</li>
      </ol>
    </nav>
  )
}

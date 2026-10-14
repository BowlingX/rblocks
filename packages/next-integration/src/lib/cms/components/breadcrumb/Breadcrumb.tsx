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
  const breadcrumb = await pageBreadcrumb(await segments)
  if (!breadcrumb) return null
  return (
    <nav
      aria-label="Breadcrumb"
      className={`mx-auto max-w-7xl px-8 pt-8 ${blogKickerClassName}`}
    >
      <ol className="flex flex-wrap gap-2">
        {breadcrumb.trail.map((above) => (
          <li key={above.id} className="flex gap-2">
            <Link href={hrefOf(documentLink(above))}>{labelOf(above)}</Link>
            <span aria-hidden="true">/</span>
          </li>
        ))}
        <li aria-current="page">{labelOf(breadcrumb.page)}</li>
      </ol>
    </nav>
  )
}

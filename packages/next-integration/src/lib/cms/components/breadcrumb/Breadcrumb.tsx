import { documentLink } from '@rblocks/core/fields'
import Link from 'next/link'

import { pageBreadcrumb } from '@/lib/cms/documents/breadcrumb'
import { hrefOf } from '@/lib/cms/routing'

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
    <nav aria-label="Breadcrumb" className="bg-white">
      <ol className="mx-auto flex max-w-7xl flex-wrap gap-2 px-8 pt-6 text-sm text-navy/60">
        {breadcrumb.trail.map((above) => (
          <li key={above.id} className="flex gap-2">
            <Link
              href={hrefOf(documentLink(above))}
              className="transition-colors hover:text-navy"
            >
              {labelOf(above)}
            </Link>
            <span aria-hidden="true">/</span>
          </li>
        ))}
        <li aria-current="page" className="text-navy">
          {labelOf(breadcrumb.page)}
        </li>
      </ol>
    </nav>
  )
}

import Link from 'next/link'

import {
  type BlogPostSummary,
  formatPostDate,
  postHref,
} from '@/lib/cms/blog/post'

import { AssetImage } from '../AssetImage'

export const blogKickerClassName =
  'text-[12.5px] font-bold tracking-[0.14em] text-gold uppercase'

/** A post teaser linking to its page. */
export function BlogPostCard({
  title,
  slug,
  date,
  category,
  cover,
}: BlogPostSummary) {
  return (
    <article>
      <Link href={postHref(slug)} className="group flex flex-col gap-4">
        <div className="relative aspect-4/3 overflow-hidden bg-navy/10">
          {cover ? (
            <AssetImage
              delivery={cover}
              fill
              sizes="(min-width: 1024px) 33vw, 100vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <div className={blogKickerClassName}>
            {category ?? formatPostDate(date)}
          </div>
          <h3 className="font-display text-2xl leading-snug text-navy group-hover:underline">
            {title}
          </h3>
          {category ? (
            <time dateTime={date} className="text-sm text-navy/60">
              {formatPostDate(date)}
            </time>
          ) : null}
        </div>
      </Link>
    </article>
  )
}

/** Stands in for a card while the posts load. */
export function BlogPostCardSkeleton() {
  return (
    <div aria-hidden className="flex animate-pulse flex-col gap-4">
      <div className="aspect-4/3 bg-navy/10" />
      <div className="h-3 w-24 bg-navy/15" />
      <div className="h-6 w-3/4 bg-navy/10" />
    </div>
  )
}

import Link from 'next/link'

import {
  type BlogPostSummary,
  formatPostDate,
  postHref,
} from '@/lib/cms/blog/post'

import { AssetImage } from '../AssetImage'

export const blogKickerClassName =
  'text-[12.5px] font-bold tracking-[0.14em] text-gold uppercase'

/** The author of a post, with their avatar, and its date. */
export function PostByline({
  author,
  date,
}: Pick<BlogPostSummary, 'author' | 'date'>) {
  return (
    <div className="flex items-center gap-2 text-sm text-navy/60">
      {author?.avatar ? (
        <span className="relative size-6 overflow-hidden rounded-full bg-navy/10">
          <AssetImage
            delivery={author.avatar}
            fill
            sizes="24px"
            className="object-cover"
          />
        </span>
      ) : null}
      {author ? <span className="text-navy">{author.name}</span> : null}
      <time dateTime={date}>{formatPostDate(date)}</time>
    </div>
  )
}

/** A post teaser linking to its page. */
export function BlogPostCard({
  title,
  slug,
  date,
  category,
  author,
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
          {category ? (
            <div className={blogKickerClassName}>{category}</div>
          ) : null}
          <h3 className="font-display text-2xl leading-snug text-navy group-hover:underline">
            {title}
          </h3>
          <PostByline author={author} date={date} />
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

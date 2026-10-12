import { Fragment, Suspense } from 'react'

import type { Metadata } from 'next'

import Link from 'next/link'
import { notFound } from 'next/navigation'

import { blogCategory, categoryHref } from '@/lib/cms/blog/categories'
import { blogKickerClassName } from '@/lib/cms/components/blog-posts/BlogPostCard'
import { PostCards } from '@/lib/cms/components/blog-posts/PostGrid'

export function generateStaticParams() {
  return [{ path: ['__placeholder'] }]
}

export async function generateMetadata({
  params,
}: PageProps<'/blog/category/[...path]'>): Promise<Metadata> {
  const found = await blogCategory((await params).path)
  return found ? { title: found.category.data.name } : {}
}

function CategoryLink({
  category,
  className,
}: {
  category: Parameters<typeof categoryHref>[0] & { data: { name: string } }
  className?: string
}) {
  const href = categoryHref(category)
  return href ? (
    <Link href={href} className={className}>
      {category.data.name}
    </Link>
  ) : (
    <span className={className}>{category.data.name}</span>
  )
}

async function BlogCategory({ path }: { path: Promise<string[]> }) {
  const found = await blogCategory(await path)
  if (!found) notFound()
  const { category, children, posts } = found
  return (
    <section className="bg-sand">
      <div className="mx-auto max-w-7xl px-8 py-24">
        <nav aria-label="Breadcrumb" className={blogKickerClassName}>
          Journal
          {category.ancestors.map((ancestor) => (
            <Fragment key={ancestor.id}>
              {' / '}
              <CategoryLink category={ancestor} />
            </Fragment>
          ))}
        </nav>
        <h1 className="mt-3.5 font-display text-[clamp(36px,4.4vw,60px)] leading-[1.08] text-balance text-navy">
          {category.data.name}
        </h1>
        {category.data.description ? (
          <p className="mt-4 max-w-2xl text-navy/70">
            {category.data.description}
          </p>
        ) : null}
        {children.length > 0 ? (
          <ul className="mt-8 flex flex-wrap gap-3">
            {children.map((child) => (
              <li key={child.id}>
                <CategoryLink
                  category={child}
                  className="inline-block border border-navy/20 px-4 py-2 text-navy"
                />
              </li>
            ))}
          </ul>
        ) : null}
        <PostCards posts={posts} className="mt-12" />
      </div>
    </section>
  )
}

export default function BlogCategoryPage({
  params,
}: PageProps<'/blog/category/[...path]'>) {
  return (
    <Suspense>
      <BlogCategory path={params.then(({ path }) => path)} />
    </Suspense>
  )
}

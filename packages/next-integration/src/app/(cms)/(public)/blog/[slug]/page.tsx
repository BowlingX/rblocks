import { Suspense } from 'react'

import type { Metadata } from 'next'

import { notFound } from 'next/navigation'

import { formatPostDate } from '@/lib/cms/blog/post'
import { blogPost, postSlugs } from '@/lib/cms/blog/posts'
import { AssetImage } from '@/lib/cms/components/AssetImage'
import { blogKickerClassName } from '@/lib/cms/components/blog-posts/BlogPostCard'

export async function generateStaticParams() {
  const slugs = await postSlugs()
  return slugs.length > 0
    ? slugs.map((slug) => ({ slug }))
    : [{ slug: '__placeholder' }]
}

export async function generateMetadata({
  params,
}: PageProps<'/blog/[slug]'>): Promise<Metadata> {
  const post = await blogPost((await params).slug)
  return post ? { title: post.title } : {}
}

async function BlogArticle({ slug }: { slug: Promise<string> }) {
  const post = await blogPost(await slug)
  if (!post) notFound()
  return (
    <article className="bg-sand">
      <header className="mx-auto flex max-w-3xl flex-col gap-4 px-8 pt-24">
        <div className={blogKickerClassName}>{post.category ?? 'Journal'}</div>
        <h1 className="font-display text-[clamp(36px,4.4vw,60px)] leading-[1.08] text-balance text-navy">
          {post.title}
        </h1>
        <time dateTime={post.date} className="text-navy/60">
          {formatPostDate(post.date)}
        </time>
      </header>
      {post.cover ? (
        <div className="relative mx-auto mt-12 aspect-[16/9] max-w-5xl overflow-hidden">
          <AssetImage
            delivery={post.cover}
            fill
            sizes="100vw"
            className="object-cover"
          />
        </div>
      ) : null}
      <div className="mx-auto prose prose-lg px-8 py-16 marker:text-gold prose-headings:font-display prose-headings:text-navy prose-a:text-navy prose-a:decoration-gold">
        {post.content}
      </div>
    </article>
  )
}

function ArticleSkeleton() {
  return (
    <div
      aria-hidden
      className="mx-auto flex max-w-3xl animate-pulse flex-col gap-4 px-8 pt-24"
    >
      <div className="h-3 w-24 bg-navy/15" />
      <div className="h-12 w-3/4 bg-navy/10" />
      <div className="h-4 w-32 bg-navy/10" />
    </div>
  )
}

export default function BlogPostPage({ params }: PageProps<'/blog/[slug]'>) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      <BlogArticle slug={params.then(({ slug }) => slug)} />
    </Suspense>
  )
}

import { Suspense } from 'react'

import type { Metadata } from 'next'

import { PreviewAccessError } from '@rblocks/core/preview'
import { getPreviewSession, PreviewExpired } from '@rblocks/next'
import { notFound } from 'next/navigation'

import { blogPost } from '@/lib/cms/blog/posts'
import { AssetImage } from '@/lib/cms/components/AssetImage'
import {
  blogKickerClassName,
  PostByline,
} from '@/lib/cms/components/blog-posts/BlogPostCard'
import { app } from '@/rblocks'

export function generateStaticParams() {
  return [{ slug: '__placeholder' }]
}

const slugOf = (params: PageProps<'/blog/[slug]'>['params']) =>
  params.then(({ slug }) => decodeURIComponent(slug))

export async function generateMetadata({
  params,
}: PageProps<'/blog/[slug]'>): Promise<Metadata> {
  try {
    const session = await getPreviewSession(app)
    const post = await blogPost(await slugOf(params))
    return {
      ...(post ? { title: post.title } : {}),
      ...(session ? { robots: { index: false, follow: false } } : {}),
    }
  } catch (error) {
    if (error instanceof PreviewAccessError)
      return {
        title: 'Preview expired',
        robots: { index: false, follow: false },
      }
    throw error
  }
}

async function BlogArticle({ slug }: { slug: Promise<string> }) {
  let post
  try {
    post = await blogPost(await slug)
  } catch (error) {
    if (error instanceof PreviewAccessError) return <PreviewExpired app={app} />
    throw error
  }
  if (!post) notFound()
  return (
    <article className="bg-sand">
      <header className="mx-auto flex max-w-3xl flex-col gap-4 px-8 pt-24">
        <div className={blogKickerClassName}>{post.category ?? 'Journal'}</div>
        <h1 className="font-display text-[clamp(36px,4.4vw,60px)] leading-[1.08] text-balance text-navy">
          {post.title}
        </h1>
        <PostByline author={post.author} date={post.date} />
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
      <BlogArticle slug={slugOf(params)} />
    </Suspense>
  )
}

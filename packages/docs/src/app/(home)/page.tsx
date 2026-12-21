import type { Metadata } from 'next'

import Link from 'next/link'

import { CreateCommand } from '@/components/home/create-command'
import { EditorStory } from '@/components/home/editor-story'
import { tagline } from '@/components/home/intro'

export const metadata: Metadata = {
  title: 'rblocks',
  description: tagline,
}

export default function HomePage() {
  return (
    <>
      <EditorStory />
      <section
        id="quick-start"
        className="mx-auto flex min-h-[70svh] w-full max-w-2xl flex-col justify-center px-4 py-24"
      >
        <h2 className="text-2xl font-semibold">Create a site</h2>
        <CreateCommand />
        <p className="text-fd-muted-foreground">
          You need Node.js 22 and Docker. The{' '}
          <Link href="/docs/quick-start" className="release-link">
            quick start
          </Link>{' '}
          covers the rest, or{' '}
          <Link href="/demo" className="release-link">
            try the editor
          </Link>{' '}
          first.
        </p>
      </section>
    </>
  )
}

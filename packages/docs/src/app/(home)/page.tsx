import type { Metadata } from 'next'

import { LogoLockup } from '@rblocks/core/ui/layout/logo'
import { Card, Cards } from 'fumadocs-ui/components/card'
import { BookOpen, Component, Play } from 'lucide-react'

import { storybookUrl } from '@/lib/site'

const tagline =
  'A schema-first, real-time collaborative CMS framework for React.'

export const metadata: Metadata = {
  title: 'rblocks',
  description: tagline,
}

export default function HomePage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-4 py-16">
      <div className="flex flex-col gap-4">
        <LogoLockup height={48} title="rblocks" />
        <p className="text-lg text-fd-muted-foreground">{tagline}</p>
      </div>
      <Cards className="md:grid-cols-3">
        <Card
          icon={<BookOpen />}
          title="Documentation"
          description="Guides, schema reference and self-hosting."
          href="/docs"
        />
        <Card
          icon={<Component />}
          title="Storybook"
          description="Editor and UI components."
          href={storybookUrl}
          external
        />
        <Card
          icon={<Play />}
          title="Demo"
          description="Try it our yourself."
          href="/demo"
        />
      </Cards>
    </div>
  )
}

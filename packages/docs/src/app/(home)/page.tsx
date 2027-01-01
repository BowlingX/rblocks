import type { Metadata } from 'next'

import Link from 'next/link'

import { AppBadges } from '@/components/app-badges'
import { ContentStack } from '@/components/home/content-stack'
import { CreateCommand } from '@/components/home/create-command'
import { EditorStory } from '@/components/home/editor-story'
import { ScrollProgress } from '@/components/home/scroll-progress'
import { SiteSchema } from '@/components/home/site-schema'
import { Wiring } from '@/components/home/wiring/wiring'
import { pageMetadata, siteDescription, siteName } from '@/lib/metadata'

export const metadata: Metadata = {
  ...pageMetadata({ title: siteName, description: siteDescription, path: '/' }),
  title: {
    absolute: `${siteName} - Self-hosted React CMS for teams and AI agents`,
  },
}

const nextSteps = [
  { href: '/docs/quick-start', text: 'Quick start' },
  { href: '/docs', text: 'Explore the docs' },
  { href: '/demo', text: 'Try the live demo' },
]

export default function HomePage() {
  return (
    <>
      <SiteSchema />
      <EditorStory />
      <ScrollProgress>
        <Wiring />
        <ContentStack>
          <h2 className="text-2xl font-semibold">
            Create your first site with one command
          </h2>
          <p className="mt-2 text-fd-muted-foreground">
            Set up a Next.js project with the visual editor, MCP endpoint, and a
            Docker Compose stack with PostgreSQL and S3-compatible storage.
          </p>
          <CreateCommand />
          <ul className="flex flex-wrap whitespace-nowrap text-fd-muted-foreground max-sm:text-sm">
            {nextSteps.map(({ href, text }, index) => (
              <li key={href}>
                <Link href={href} className="release-link">
                  {text}
                </Link>
                {index < nextSteps.length - 1 && (
                  <span aria-hidden="true" className="mx-2">
                    /
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-fd-muted-foreground">
            The{' '}
            <Link href="/docs/self-hosting/native-app" className="release-link">
              native editor
            </Link>{' '}
            for iPhone, iPad and Mac is in beta on TestFlight.
          </p>
          <AppBadges />
        </ContentStack>
      </ScrollProgress>
    </>
  )
}

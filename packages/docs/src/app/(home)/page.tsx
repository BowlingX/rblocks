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

export default function HomePage() {
  return (
    <>
      <SiteSchema />
      <EditorStory />
      <ScrollProgress>
        <Wiring />
        <ContentStack>
          <h2 className="text-2xl font-semibold">Create a site</h2>
          <CreateCommand />
          <p className="text-fd-muted-foreground">
            Check out the{' '}
            <Link href="/docs/quick-start" className="release-link">
              quickstart guide
            </Link>{' '}
            or{' '}
            <Link href="/demo" className="release-link">
              try the editor live
            </Link>
            .
          </p>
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

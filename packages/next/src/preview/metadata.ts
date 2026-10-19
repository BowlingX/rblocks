import type { Metadata } from 'next'

import type { App } from '#define.js'

import { NOINDEX } from '#noindex.js'
import { getPreviewSession } from '#preview/session.js'

/** Metadata for a route that follows preview mode; never indexed while previewing. */
export async function previewMetadata(
  app: App,
  build: () => Metadata | Promise<Metadata>,
) {
  const [session, metadata] = await Promise.all([
    getPreviewSession(app),
    build(),
  ])
  return session ? { ...metadata, robots: NOINDEX } : metadata
}

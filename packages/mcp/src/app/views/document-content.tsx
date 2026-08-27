'use client'

import type { StaticDocument } from '@rblocks/core/cms/static'

import { ClientStaticRenderer } from '@rblocks/core/cms/static'

import { useAppConfig } from '../config-context.js'

/** The consumer's components rendered from a snapshot, with the site's resolvers and links. */
export function DocumentContent({
  document,
  onReadyChange,
  onErrorChange,
}: {
  document: StaticDocument
  onReadyChange: (ready: boolean) => void
  onErrorChange: (failed: boolean) => void
}) {
  const { renderer } = useAppConfig()
  return (
    <ClientStaticRenderer
      {...renderer}
      document={document}
      onReadyChange={onReadyChange}
      onErrorChange={onErrorChange}
    />
  )
}

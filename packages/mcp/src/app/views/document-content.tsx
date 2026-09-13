'use client'

import type { StaticDocument } from '@rblocks/core/cms/static'

import { ClientStaticRenderer } from '@rblocks/core/cms/static'

import { useAppConfig } from '../config-context.js'

export function DocumentContent({
  document,
  onReadyChange,
  onError,
}: {
  document: StaticDocument
  onReadyChange: (ready: boolean) => void
  onError: () => void
}) {
  const { renderer } = useAppConfig()
  return (
    <ClientStaticRenderer
      {...renderer}
      document={document}
      onReadyChange={onReadyChange}
      onError={onError}
    />
  )
}

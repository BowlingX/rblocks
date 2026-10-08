'use client'

import type { StaticDocument } from '@rblocks/core/cms/static'

import { useRegistryInput } from '@rblocks/core/app/intl'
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
  const registry = useRegistryInput(renderer.registry)
  return (
    <ClientStaticRenderer
      {...renderer}
      registry={registry}
      document={document}
      onReadyChange={onReadyChange}
      onError={onError}
    />
  )
}

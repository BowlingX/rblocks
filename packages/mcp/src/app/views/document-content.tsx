'use client'

import type { StaticDocument } from '@rblocks/core/cms/static'

import { useRegistryInput } from '@rblocks/core/app/intl'
import { ClientStaticRenderer } from '@rblocks/core/cms/static'

import type { SnapshotArgs } from '#tools/render/target.js'

import { useAppConfig } from '../config-context.js'
import { useListResolve } from '../snapshot/list-resolve.js'

export function DocumentContent({
  document,
  snapshot,
  onReadyChange,
  onError,
}: {
  document: StaticDocument
  snapshot: SnapshotArgs
  onReadyChange: (ready: boolean) => void
  onError: () => void
}) {
  const { renderer } = useAppConfig()
  const registry = useRegistryInput(renderer.registry)
  const resolve = useListResolve(snapshot)
  return (
    <ClientStaticRenderer
      registry={registry}
      resolve={resolve}
      resolveDocumentHref={renderer.resolveDocumentHref}
      document={document}
      onReadyChange={onReadyChange}
      onError={onError}
    />
  )
}

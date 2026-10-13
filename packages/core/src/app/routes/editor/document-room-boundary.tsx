'use client'

import { type ReactNode, useMemo } from 'react'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'

import { useSession } from '#app/auth/client.jsx'
import {
  ANONYMOUS_AWARENESS_USER,
  colorForUser,
  SESSION_COLOR,
} from '#sync/awareness-user.js'
import { DocumentRoom } from '#sync/document-room.jsx'
import { isUuid } from '#utils/uuid'

import { SyncedDocumentProviders } from './synced-document-providers.js'
import { useVariantYdoc } from './use-variant-ydoc.js'
import { type DocumentTarget } from './workspace-path.js'

interface Props {
  target: DocumentTarget | null
  config: WorkspaceConfigValue
  children: ReactNode
}

function useAwarenessUser() {
  const { data } = useSession()
  const avatar = data?.user.image?.split('/').at(-1)
  return useMemo(
    () => ({
      name: data?.user.name ?? ANONYMOUS_AWARENESS_USER.name,
      color: data?.user.id ? colorForUser(data.user.id) : SESSION_COLOR,
      ...(isUuid(avatar) ? { avatar } : {}),
    }),
    [data?.user.name, data?.user.id, avatar],
  )
}

export function DocumentRoomBoundary({ target, config, children }: Props) {
  const variantId = target?.variantId ?? null
  const ydoc = useVariantYdoc(variantId)
  const user = useAwarenessUser()

  return (
    <DocumentRoom id={variantId} document={ydoc} user={user}>
      <SyncedDocumentProviders ydoc={ydoc} target={target} config={config}>
        {children}
      </SyncedDocumentProviders>
    </DocumentRoom>
  )
}

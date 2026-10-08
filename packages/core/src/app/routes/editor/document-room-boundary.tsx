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
import { type WorkspaceKind } from './workspace-path.js'

interface Props {
  variantId: string
  documentId: string
  treeRowId: string
  kind: WorkspaceKind
  config: WorkspaceConfigValue
  children: ReactNode
}

export function DocumentRoomBoundary({
  variantId,
  documentId,
  treeRowId,
  kind,
  config,
  children,
}: Props) {
  const ydoc = useVariantYdoc(variantId)
  const { data } = useSession()
  const avatar = data?.user.image?.split('/').at(-1)
  const user = useMemo(
    () => ({
      name: data?.user.name ?? ANONYMOUS_AWARENESS_USER.name,
      color: data?.user.id ? colorForUser(data.user.id) : SESSION_COLOR,
      ...(isUuid(avatar) ? { avatar } : {}),
    }),
    [data?.user.name, data?.user.id, avatar],
  )

  return (
    <DocumentRoom id={variantId} document={ydoc} user={user}>
      <SyncedDocumentProviders
        ydoc={ydoc}
        treeRowId={treeRowId}
        kind={kind}
        documentId={documentId}
        variantId={variantId}
        config={config}
      >
        {children}
      </SyncedDocumentProviders>
    </DocumentRoom>
  )
}

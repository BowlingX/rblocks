'use client'

import { use, useEffect, useState } from 'react'

import type * as Y from 'yjs'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'

/** True once the open room has synced `ydoc`; false outside a room and for any other doc. */
export function useCurrentRoomSynced(ydoc: Y.Doc | null) {
  const provider = use(HocuspocusRoomContext)?.provider ?? null
  const [synced, setSynced] = useState(false)

  useEffect(() => {
    const matches = provider !== null && provider.document === ydoc
    setSynced(matches && provider.synced)
    if (!matches) return
    const onSynced = () => setSynced(true)
    provider.on('synced', onSynced)
    return () => {
      provider.off('synced', onSynced)
    }
  }, [ydoc, provider])

  return synced
}

'use client'

import { useEffect, useState } from 'react'

import type * as Y from 'yjs'

import {
  useHocuspocusEvent,
  useHocuspocusProvider,
} from '@hocuspocus/provider-react'

export function useCurrentRoomSynced(ydoc: Y.Doc) {
  const provider = useHocuspocusProvider()
  const [synced, setSynced] = useState(false)

  useHocuspocusEvent('synced', () => {
    if (provider.document === ydoc) setSynced(true)
  })

  useEffect(() => {
    setSynced(provider.document === ydoc && provider.synced)
  }, [ydoc, provider])

  return synced
}

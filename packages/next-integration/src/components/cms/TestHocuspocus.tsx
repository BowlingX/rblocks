'use client'

import { HocuspocusProvider } from '@hocuspocus/provider'
import { DocumentContext } from '@rblocks/core/cms'
import { type PropsWithChildren, useEffect, useRef, useState } from 'react'
import * as Y from 'yjs'

type Props = PropsWithChildren & {
  id: string
}

export const TestHocuspocus = ({ children, id }: Props) => {
  const document = useRef(new Y.Doc())
  const [synced, setSynced] = useState(false)
  const [provider, setProvider] = useState<HocuspocusProvider | null>(null)

  useEffect(() => {
    const p = new HocuspocusProvider({
      url: `ws://${location.hostname}:9001`,
      name: id || crypto.randomUUID(),
      document: document.current,
      onSynced: () => {
        setSynced(true)
      },
    })
    setProvider(p)
    return () => {
      p.detach()
      setProvider(null)
    }
  }, [id])

  return (
    <DocumentContext.Provider
      value={{ document: document.current, provider, synced }}
    >
      {children}
    </DocumentContext.Provider>
  )
}

'use client'

import {
  type PropsWithChildren,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  HocuspocusProvider,
  HocuspocusProviderWebsocket,
} from '@hocuspocus/provider'
import { DocumentContext } from '@rblocks/core/cms'
import * as Y from 'yjs'

type Props = PropsWithChildren & {
  id: string
}

// TODO: Move to core / reimplement within core
export const TestHocuspocus = ({ children, id }: Props) => {
  const document = useRef(new Y.Doc())
  const [synced, setSynced] = useState(false)
  const [provider, setProvider] = useState<HocuspocusProvider | null>(null)

  useEffect(() => {
    const websocketProvider = new HocuspocusProviderWebsocket({
      url: `ws://${location.hostname}:9000/collaboration`,
      autoConnect: true,
    })

    const docName = id || crypto.randomUUID()

    const subdocProviders = new Map<
      string,
      { provider: HocuspocusProvider; doc: Y.Doc }
    >()

    function syncSubdoc(subdoc: Y.Doc) {
      const existing = subdocProviders.get(subdoc.guid)
      if (existing) {
        if (existing.doc === subdoc) return
        existing.provider.detach()
        subdocProviders.delete(subdoc.guid)
      }

      const subdocProvider = new HocuspocusProvider({
        websocketProvider,
        name: subdoc.guid,
        document: subdoc,
        onSynced: () => {
          for (const nested of subdoc.getSubdocs()) {
            syncSubdoc(nested)
          }
        },
      })
      subdocProvider.attach()
      subdocProviders.set(subdoc.guid, {
        provider: subdocProvider,
        doc: subdoc,
      })

      subdoc.on('subdocs', ({ added, removed }) => {
        for (const nested of added) syncSubdoc(nested)
        for (const nested of removed) unsyncSubdoc(nested)
      })
    }

    function unsyncSubdoc(subdoc: Y.Doc) {
      const entry = subdocProviders.get(subdoc.guid)
      if (entry) {
        entry.provider.detach()
        subdocProviders.delete(subdoc.guid)
      }
    }

    const parentProvider = new HocuspocusProvider({
      websocketProvider,
      name: docName,
      document: document.current,
      onSynced: () => {
        for (const subdoc of document.current.getSubdocs()) {
          syncSubdoc(subdoc)
        }
        setSynced(true)
      },
    })

    parentProvider.attach()

    document.current.on('subdocs', ({ added, removed }) => {
      for (const subdoc of added) syncSubdoc(subdoc)
      for (const subdoc of removed) unsyncSubdoc(subdoc)
    })

    setProvider(parentProvider)

    return () => {
      for (const entry of subdocProviders.values()) {
        entry.provider.detach()
      }
      subdocProviders.clear()
      parentProvider.detach()
      websocketProvider.destroy()
      setProvider(null)
    }
  }, [id])

  const contextValue = useMemo(
    () => ({ document: document.current, provider, synced }),
    [provider, synced],
  )

  return (
    <DocumentContext.Provider value={contextValue}>
      {children}
    </DocumentContext.Provider>
  )
}

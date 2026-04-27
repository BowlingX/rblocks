'use client'

import {
  type PropsWithChildren,
  use,
  useCallback,
  useEffect,
  useRef,
} from 'react'

import { HocuspocusProvider } from '@hocuspocus/provider'
import {
  HocuspocusProviderWebsocketComponent,
  HocuspocusRoom,
  HocuspocusContext,
  useHocuspocusEvent,
} from '@hocuspocus/provider-react'
import { NonEmptyObject } from 'type-fest'
import * as Y from 'yjs'

type Props = PropsWithChildren & {
  id?: string
  document?: Y.Doc
}

type SubdocProps = NonEmptyObject<Pick<Props, 'document'>>

const SubdocSync = ({ document }: SubdocProps) => {
  const context = use(HocuspocusContext)

  if (!context)
    throw new Error('SubdocSync must be used within a Hocuspocus component')

  useHocuspocusEvent('synced', () => {
    for (const subdoc of document.getSubdocs()) {
      syncSubdoc(subdoc)
    }
  })

  const subdocProviders = useRef(
    new Map<string, { provider: HocuspocusProvider; doc: Y.Doc }>(),
  )

  const unsyncSubdoc = useCallback((subdoc: Y.Doc) => {
    const entry = subdocProviders.current.get(subdoc.guid)
    if (entry) {
      entry.provider.detach()
      subdocProviders.current.delete(subdoc.guid)
    }
  }, [])

  const syncSubdoc = useCallback(
    (subdoc: Y.Doc) => {
      const existing = subdocProviders.current.get(subdoc.guid)
      if (existing) {
        if (existing.doc === subdoc) {
          return
        }
        existing.provider.detach()
        subdocProviders.current.delete(subdoc.guid)
      }

      const subdocProvider = new HocuspocusProvider({
        websocketProvider: context.websocketProvider,
        name: subdoc.guid,
        document: subdoc,
        sessionAwareness: false,
        onSynced: () => {
          for (const nested of subdoc.getSubdocs()) {
            syncSubdoc(nested)
          }
        },
      })
      subdocProvider.attach()
      subdocProviders.current.set(subdoc.guid, {
        provider: subdocProvider,
        doc: subdoc,
      })

      subdoc.on('subdocs', ({ added, removed }) => {
        for (const nested of added) {
          syncSubdoc(nested)
        }
        for (const nested of removed) {
          unsyncSubdoc(nested)
        }
      })
    },
    [context, unsyncSubdoc],
  )

  useEffect(() => {
    document.on('subdocs', ({ added, removed }) => {
      for (const subdoc of added) {
        syncSubdoc(subdoc)
      }
      for (const subdoc of removed) {
        unsyncSubdoc(subdoc)
      }
    })

    const providers = subdocProviders.current

    return () => {
      for (const entry of providers.values()) {
        entry.provider.detach()
      }
      providers.clear()
    }
  }, [document, syncSubdoc, unsyncSubdoc])

  return null
}

export const Hocuspocus = ({ children, id, document }: Props) => {
  return (
    <HocuspocusProviderWebsocketComponent
      url={`ws://${location.hostname}:9000/api/collaboration`}
    >
      {id && document ? (
        <HocuspocusRoom name={id} document={document}>
          <SubdocSync document={document} />
          {children}
        </HocuspocusRoom>
      ) : (
        children
      )}
    </HocuspocusProviderWebsocketComponent>
  )
}

import { useCallback, useMemo, useSyncExternalStore } from 'react'

import {
  type PageDocument,
  type SchemaRegistry,
  reachableComponentTypes,
} from '#cms'

import { useDocumentNavigation } from '../../document-navigation.js'

function useDocType(doc: PageDocument<SchemaRegistry> | null) {
  const subscribe = useCallback(
    (cb: () => void) => {
      const meta = doc?.getMeta()
      if (!meta) return () => {}
      meta.observe(cb)
      return () => meta.unobserve(cb)
    },
    [doc],
  )
  const getSnapshot = () => doc?.getDocType() ?? null
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/**
 * Component types reachable in the current document, derived from the document
 * type's root `allowedTypes` and the slot graph. Null when unrestricted (no
 * navigation context, symbol documents, or no root restriction).
 */
export function useReachableComponentTypes() {
  const navigation = useDocumentNavigation()
  const currentDoc = navigation?.currentDoc ?? null
  const docType = useDocType(currentDoc)

  return useMemo(() => {
    void docType
    if (!currentDoc) return null
    const allowed = currentDoc.getRootAllowedTypes()
    return allowed && reachableComponentTypes(currentDoc.registry, allowed)
  }, [currentDoc, docType])
}

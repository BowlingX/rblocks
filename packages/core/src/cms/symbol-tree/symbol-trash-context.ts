import { createContext, use, useCallback } from 'react'

import type { PageDocument, SchemaRegistry } from '../document.js'

export type IsSymbolTrashed = (symbolId: string) => boolean

/** Whether a symbol is in the trash; the editor supplies it so refs to such a symbol show a placeholder. */
export const SymbolTrashContext = createContext<IsSymbolTrashed | undefined>(
  undefined,
)

/** Tells whether a node of `doc` is a ref to a symbol in the trash. */
export function useIsTrashedSymbolRef() {
  const isSymbolTrashed = use(SymbolTrashContext)
  return useCallback(
    (doc: PageDocument<SchemaRegistry>, nodeId: string) => {
      const symbolId = doc.getSymbolRefId(nodeId)
      return !!symbolId && !!isSymbolTrashed?.(symbolId)
    },
    [isSymbolTrashed],
  )
}

/** Tells whether a node of `doc` is a ref to a symbol outside the trash. */
export function useIsLiveSymbolRef() {
  const isTrashedSymbolRef = useIsTrashedSymbolRef()
  return useCallback(
    (doc: PageDocument<SchemaRegistry>, nodeId: string) =>
      doc.isSymbolRef(nodeId) && !isTrashedSymbolRef(doc, nodeId),
    [isTrashedSymbolRef],
  )
}

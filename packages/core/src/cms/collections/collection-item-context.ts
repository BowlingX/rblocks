'use client'

import { createContext, use } from 'react'

/** The item a collection item form edits, so pickers of its own collection leave it out. */
export const CollectionItemContext = createContext<{
  collection: string
  itemId: string
} | null>(null)

/** The id of the item a form of `collection` edits; null elsewhere. */
export function useEditedItemId(collection: string) {
  const edited = use(CollectionItemContext)
  return edited?.collection === collection ? edited.itemId : null
}

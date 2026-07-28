'use client'

import { useDocumentNavigation } from '../document-navigation.js'

const ROOT_DOC_KEY = 'root'

export function usePresenceDocKey(): string {
  const navigation = useDocumentNavigation()
  return navigation?.stack.at(-1)?.symbolId ?? ROOT_DOC_KEY
}

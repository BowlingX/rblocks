'use client'

import { CanvasFloatingBar } from '#editor/canvas'
import { useDocumentNavigation } from '#editor/document-navigation.jsx'

export const AppShellBottomBar = () => {
  const navigation = useDocumentNavigation()
  if (!navigation) return null
  return <CanvasFloatingBar />
}

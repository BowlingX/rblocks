'use client'

import { type ReactNode, createContext, use } from 'react'

const EditorExtensionsContext = createContext<ReactNode>(null)

interface ProviderProps {
  extensions: ReactNode
  children: ReactNode
}

export function EditorExtensionsProvider({
  extensions,
  children,
}: ProviderProps) {
  return (
    <EditorExtensionsContext value={extensions}>
      {children}
    </EditorExtensionsContext>
  )
}

export function EditorExtensions() {
  const extensions = use(EditorExtensionsContext)
  return <>{extensions}</>
}

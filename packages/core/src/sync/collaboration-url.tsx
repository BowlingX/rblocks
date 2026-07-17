'use client'

import { type ReactNode, createContext, use } from 'react'

const CollaborationUrlContext = createContext<string | null>(null)

export function CollaborationUrlProvider({
  url,
  children,
}: {
  url?: string
  children: ReactNode
}) {
  return (
    <CollaborationUrlContext value={url ?? null}>
      {children}
    </CollaborationUrlContext>
  )
}

export function useCollaborationUrl(): string {
  const url = use(CollaborationUrlContext)
  if (!url) {
    throw new Error('useCollaborationUrl requires a CollaborationUrlProvider')
  }
  return url
}

'use client'

import type { ReactNode } from 'react'

import { AuthClientProvider } from '@rblocks/core/internal/app/auth/client.jsx'

const session = {
  session: { id: 'session' },
  user: { id: 'editor' },
  permissions: ['content_read', 'content_write'],
}

const fetchOptions = {
  customFetchImpl: () => Promise.resolve(Response.json(session)),
}

/** Signs in an editor who may change content, without a backend. */
export function EditorSession({ children }: { children: ReactNode }) {
  return (
    <AuthClientProvider baseURL="http://localhost" fetchOptions={fetchOptions}>
      {children}
    </AuthClientProvider>
  )
}

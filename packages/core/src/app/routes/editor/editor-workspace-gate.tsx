'use client'

import { type ReactNode } from 'react'

import { useMatch, useSearchParams } from 'react-router'

import { EditorCanvasProvider } from '#editor/canvas'
import { Hocuspocus } from '#sync/hocuspocus.jsx'

import { EditorWorkspaceProvider } from './editor-workspace-provider.js'

function useActiveDocumentTreeId(): string | null {
  const match = useMatch('/documents/:documentTreeId/*')
  return match?.params['documentTreeId'] ?? null
}

function useActiveVariantId(): string | null {
  const [params] = useSearchParams()
  return params.get('v')
}

export function EditorWorkspaceGate({ children }: { children: ReactNode }) {
  const documentTreeId = useActiveDocumentTreeId()
  const variantId = useActiveVariantId()
  return (
    <Hocuspocus>
      <EditorCanvasProvider>
        <EditorWorkspaceProvider
          documentTreeId={documentTreeId}
          variantId={variantId}
        >
          {children}
        </EditorWorkspaceProvider>
      </EditorCanvasProvider>
    </Hocuspocus>
  )
}

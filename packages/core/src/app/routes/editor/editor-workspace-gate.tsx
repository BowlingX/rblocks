'use client'

import { type ReactNode } from 'react'

import { useSearchParams } from 'react-router'

import { EditorCanvasProvider } from '#editor/canvas'
import { Hocuspocus } from '#sync/hocuspocus.jsx'

import { EditorWorkspaceProvider } from './editor-workspace-provider.js'
import { useWorkspaceTarget } from './use-workspace-kind.js'

function useActiveVariantId(): string | null {
  const [params] = useSearchParams()
  return params.get('v')
}

export function EditorWorkspaceGate({ children }: { children: ReactNode }) {
  const target = useWorkspaceTarget()
  const variantId = useActiveVariantId()
  return (
    <Hocuspocus>
      <EditorCanvasProvider>
        <EditorWorkspaceProvider
          treeRowId={target?.treeRowId ?? null}
          kind={target?.kind ?? null}
          variantId={variantId}
        >
          {children}
        </EditorWorkspaceProvider>
      </EditorCanvasProvider>
    </Hocuspocus>
  )
}

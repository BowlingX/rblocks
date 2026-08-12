'use client'

import { type ReactNode, createContext, use, useEffect, useId } from 'react'

import { EditorFramesProvider } from './editor-frames-context.js'
import { EditorStoreProvider } from './editor-store-context.js'
import { RichTextEditingProvider } from './richtext/richtext-store-context.js'

const EditorInstanceContext = createContext<string | null>(null)

const instanceStack: string[] = []
let interactedInstanceId: string | null = null

export function isEditorInstanceActive(id: string | null) {
  if (id === null) return true
  return id === (interactedInstanceId ?? instanceStack.at(-1))
}

function handleActivation(event: Event) {
  const target = event.target
  if (!(target instanceof Element)) return
  const id = target.closest<HTMLElement>('[data-editor-instance]')?.dataset[
    'editorInstance'
  ]
  if (id) interactedInstanceId = id
}

function registerInstance(id: string) {
  if (instanceStack.length === 0) {
    window.addEventListener('pointerdown', handleActivation, { capture: true })
    window.addEventListener('focusin', handleActivation, { capture: true })
  }
  instanceStack.push(id)
  return () => {
    const index = instanceStack.lastIndexOf(id)
    if (index !== -1) instanceStack.splice(index, 1)
    if (interactedInstanceId === id) interactedInstanceId = null
    if (instanceStack.length === 0) {
      window.removeEventListener('pointerdown', handleActivation, {
        capture: true,
      })
      window.removeEventListener('focusin', handleActivation, {
        capture: true,
      })
    }
  }
}

export function EditorInstanceProvider({ children }: { children: ReactNode }) {
  const parent = use(EditorInstanceContext)
  const id = useId()
  const instanceId = parent ?? id

  useEffect(() => {
    if (parent) return
    return registerInstance(instanceId)
  }, [parent, instanceId])

  return (
    <EditorInstanceContext.Provider value={instanceId}>
      <EditorStoreProvider>
        <RichTextEditingProvider>
          <EditorFramesProvider>{children}</EditorFramesProvider>
        </RichTextEditingProvider>
      </EditorStoreProvider>
    </EditorInstanceContext.Provider>
  )
}

export function useEditorInstanceId() {
  return use(EditorInstanceContext)
}

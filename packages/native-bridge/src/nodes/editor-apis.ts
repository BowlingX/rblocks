'use client'

import { createContext, use } from 'react'

import type { EditorApiMethods } from '@rblocks/core/schema'

import {
  createApiFanout,
  type EditorApiHandles,
  registerApiHandle,
} from '@rblocks/core/internal/editor/canvas-controls/api-registry.js'
import { createStore } from 'zustand/vanilla'

/** The editor apis the components on the canvas expose, one handle per frame that renders the node; `version` counts their changes. */
export function createEditorApis() {
  const handles: EditorApiHandles = new Map()
  const versions = createStore(() => ({ version: 0 }))
  const changed = () =>
    versions.setState(({ version }) => ({ version: version + 1 }))
  return {
    versions,
    /** Tells that what the apis answer may have changed, as after an action ran. */
    changed,
    register(nodeId: string, handle: EditorApiMethods) {
      const unregister = registerApiHandle(handles, nodeId, handle)
      changed()
      return () => {
        unregister()
        changed()
      }
    },
    /** The node's api, whose calls go to every frame's handle and answer with the first frame's. */
    of(nodeId: string) {
      return createApiFanout(handles, nodeId)
    },
  }
}

export type EditorApis = ReturnType<typeof createEditorApis>

export const EditorApisContext = createContext<EditorApis | null>(null)

/** The editor apis of the nearest canvas surface. */
export function useEditorApis() {
  const apis = use(EditorApisContext)
  if (!apis)
    throw new Error('useEditorApis must be used within a canvas surface')
  return apis
}

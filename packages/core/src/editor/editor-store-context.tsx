'use client'

import { createScopedStoreContext } from './scoped-store-context.js'
import { createEditorStore } from './store.js'

const context = createScopedStoreContext(createEditorStore)

export const EditorStoreProvider = context.Provider
export const useEditorStoreApi = context.useStoreApi
export const useEditorStore = context.useScopedStore
export const getActiveEditorStore = context.getActiveStore

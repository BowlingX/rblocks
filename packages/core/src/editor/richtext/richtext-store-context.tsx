'use client'

import { createScopedStoreContext } from '../scoped-store-context.js'
import { createRichTextEditingStore } from './richtext-store.js'

const context = createScopedStoreContext(createRichTextEditingStore)

export const RichTextEditingProvider = context.Provider
export const useRichTextEditingStoreApi = context.useStoreApi
export const useRichTextEditingStore = context.useScopedStore
export const getActiveRichTextEditingStore = context.getActiveStore

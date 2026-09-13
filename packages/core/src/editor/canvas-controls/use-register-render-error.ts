'use client'

import { useEditorStoreApi } from '../editor-store-context.js'

export function useRegisterRenderError() {
  return useEditorStoreApi().getState().registerRenderError
}

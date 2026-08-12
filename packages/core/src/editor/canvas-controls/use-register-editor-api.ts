'use client'

import { useEditorStoreApi } from '../editor-store-context.js'

export function useRegisterEditorApi() {
  return useEditorStoreApi().getState().registerEditorApiHandle
}

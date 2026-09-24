'use client'

import { useHocuspocusProvider } from '@hocuspocus/provider-react'

export function useOptionalHocuspocusProvider() {
  try {
    // oxlint-disable-next-line eslint-plugin-react-hooks/rules-of-hooks, react/hooks
    return useHocuspocusProvider()
  } catch {
    return null
  }
}

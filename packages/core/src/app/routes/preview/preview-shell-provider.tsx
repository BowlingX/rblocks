'use client'

import type { PropsWithChildren } from 'react'

import { Preview } from '#ui/preview'

import { usePreviewUrlSyncedStore } from './use-preview-mode.js'
import {
  PreviewTargetContext,
  useComputedPreviewTarget,
} from './use-preview-target.js'

/**
 * Hosts the preview store and target above the app shell so the topbar
 * controls and the canvas overlay share them. Always mounted; the URL sync
 * only engages on preview routes.
 */
export function PreviewShellProvider({ children }: PropsWithChildren) {
  const store = usePreviewUrlSyncedStore()
  const target = useComputedPreviewTarget()
  return (
    <Preview.Root store={store}>
      <PreviewTargetContext value={target}>{children}</PreviewTargetContext>
    </Preview.Root>
  )
}

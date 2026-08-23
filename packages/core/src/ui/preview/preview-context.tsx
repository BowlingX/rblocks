'use client'

import {
  type PropsWithChildren,
  createContext,
  use,
  useMemo,
  useState,
} from 'react'

import { useStore } from 'zustand'

import {
  type CreatePreviewStoreOptions,
  type FrameGeometry,
  type PreviewStore,
  type PreviewStoreApi,
  createPreviewStore,
  selectFrameGeometry,
} from './preview-store.js'

const PreviewContext = createContext<PreviewStoreApi | null>(null)

export function usePreviewStoreApi() {
  const store = use(PreviewContext)
  if (!store) {
    throw new Error('usePreviewStore must be used within a Preview.Root')
  }
  return store
}

export function usePreviewStore<T>(selector: (state: PreviewStore) => T) {
  return useStore(usePreviewStoreApi(), selector)
}

export function useFrameGeometry(): FrameGeometry {
  const width = usePreviewStore((state) => selectFrameGeometry(state).width)
  const height = usePreviewStore((state) => selectFrameGeometry(state).height)
  const maxWidth = usePreviewStore(
    (state) => selectFrameGeometry(state).maxWidth,
  )
  const maxHeight = usePreviewStore(
    (state) => selectFrameGeometry(state).maxHeight,
  )
  return useMemo(
    () => ({ width, height, maxWidth, maxHeight }),
    [width, height, maxWidth, maxHeight],
  )
}

export interface PreviewRootProps extends PropsWithChildren<CreatePreviewStoreOptions> {
  /** External store instance; created from the initial props when omitted */
  store?: PreviewStoreApi
}

/** Provides the preview store to the composable Preview parts. */
export function Root({ children, store, ...init }: PreviewRootProps) {
  const [value] = useState(() => store ?? createPreviewStore(init))
  return <PreviewContext value={value}>{children}</PreviewContext>
}

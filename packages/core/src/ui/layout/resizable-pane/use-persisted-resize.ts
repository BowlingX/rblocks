'use client'

import { useEffect, useState } from 'react'

import { readLocalStorage, writeLocalStorage } from '#utils/local-storage.js'

import { useResize } from '../resizable-sidebar/use-resize.js'

export interface PersistedResizeOptions {
  position: 'left' | 'right'
  defaultWidth: number
  minWidth: number
  maxWidth: number
  /** Remembers the width in local storage under this key. */
  storageKey?: string
}

function storedWidth(key: string | undefined, min: number, max: number) {
  const value = key ? Number(readLocalStorage(key)) : Number.NaN
  return value >= min && value <= max ? value : undefined
}

/** `useResize` without collapsing, remembering the width once a drag ends; `handle` spreads onto a `ResizeHandle`. */
export function usePersistedResize({
  storageKey,
  ...options
}: PersistedResizeOptions) {
  const [width, setWidth] = useState(
    () =>
      storedWidth(storageKey, options.minWidth, options.maxWidth) ??
      options.defaultWidth,
  )
  const resize = useResize({
    ...options,
    width,
    onWidthChange: setWidth,
    collapsed: false,
  })
  useEffect(() => {
    if (storageKey && !resize.isResizing) {
      writeLocalStorage(storageKey, String(width))
    }
  }, [storageKey, width, resize.isResizing])
  return {
    width: resize.width,
    isResizing: resize.isResizing,
    handle: {
      position: options.position,
      handleProps: resize.handleProps,
      width: resize.width,
      minWidth: options.minWidth,
      maxWidth: options.maxWidth,
    },
  }
}

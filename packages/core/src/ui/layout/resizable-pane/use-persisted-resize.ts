'use client'

import { useEffect, useState } from 'react'

import { readLocalStorage, writeLocalStorage } from '#utils/local-storage.js'

import { useResize } from '../resize/use-resize.js'

export interface PersistedResizeOptions {
  position: 'left' | 'right'
  defaultWidth: number
  minWidth: number
  maxWidth: number
  storageKey?: string
}

function storedWidth(key: string | undefined, min: number, max: number) {
  const value = key ? Number(readLocalStorage(key)) : Number.NaN
  return value >= min && value <= max ? value : undefined
}

/** `useResize` without collapsing, persisting the width after each drag. */
export function usePersistedResize({
  position,
  defaultWidth,
  minWidth,
  maxWidth,
  storageKey,
}: PersistedResizeOptions) {
  const [width, setWidth] = useState(
    () => storedWidth(storageKey, minWidth, maxWidth) ?? defaultWidth,
  )
  const resize = useResize({
    position,
    defaultSize: defaultWidth,
    minSize: minWidth,
    maxSize: maxWidth,
    size: width,
    onSizeChange: setWidth,
    collapsed: false,
  })
  useEffect(() => {
    if (storageKey && !resize.isResizing) {
      writeLocalStorage(storageKey, String(width))
    }
  }, [storageKey, width, resize.isResizing])
  return {
    width: resize.size,
    isResizing: resize.isResizing,
    handle: {
      position,
      handleProps: resize.handleProps,
      size: resize.size,
      minSize: minWidth,
      maxSize: maxWidth,
    },
  }
}

'use client'

import { useCallback, useEffect, useState } from 'react'

import { readLocalStorage, writeLocalStorage } from '#utils/local-storage.js'

import { useResize } from '../resize/use-resize.js'

const MIN_HEIGHT = 120

/** Height that stays for the content above the pane. */
const MIN_REMAINING = 120

interface PaneState {
  /** Share of the column's height the open pane takes. */
  share: number
  open: boolean
}

const DEFAULT_STATE: PaneState = { share: 0.45, open: true }

const STORED_STATE = /^(0\.\d+) (open|closed)$/u

function storedState(key: string | undefined) {
  const stored = STORED_STATE.exec(key ? (readLocalStorage(key) ?? '') : '')
  if (!stored) return DEFAULT_STATE
  return { share: Number(stored[1]), open: stored[2] === 'open' }
}

/** A ref for an element and the height of its parent, 0 until measured. */
function useParentHeight() {
  const [height, setHeight] = useState(0)
  const ref = useCallback((element: HTMLElement | null) => {
    const parent = element?.parentElement
    if (!parent) return
    const observer = new ResizeObserver(([entry]) =>
      setHeight(entry!.contentRect.height),
    )
    observer.observe(parent)
    return () => observer.disconnect()
  }, [])
  return [ref, height] as const
}

/** Keeps a pane's height as a share of its column, so it follows the window; `storageKey` remembers it in local storage. */
export function usePaneState(storageKey?: string) {
  const [state, setState] = useState(() => storedState(storageKey))
  const [paneRef, column] = useParentHeight()

  const setHeight = useCallback(
    (height: number) => {
      if (column > 0) setState((prev) => ({ ...prev, share: height / column }))
    },
    [column],
  )
  const setOpen = useCallback(
    (open: boolean) => setState((prev) => ({ ...prev, open })),
    [],
  )
  const setCollapsed = useCallback(
    (collapsed: boolean) => setOpen(!collapsed),
    [setOpen],
  )

  const { isResizing, handle } = useResize({
    position: 'bottom',
    defaultSize: DEFAULT_STATE.share * column,
    minSize: MIN_HEIGHT,
    maxSize: Math.max(MIN_HEIGHT, column - MIN_REMAINING),
    size: state.share * column,
    onSizeChange: setHeight,
    collapsed: !state.open,
    onCollapsedChange: setCollapsed,
  })

  useEffect(() => {
    if (!storageKey || isResizing) return
    writeLocalStorage(
      storageKey,
      `${state.share} ${state.open ? 'open' : 'closed'}`,
    )
  }, [storageKey, state, isResizing])

  const percent = `${state.share * 100}%`
  return {
    paneRef,
    open: state.open,
    setOpen,
    isResizing,
    /** The open pane's height for CSS; a drag may pull it past its bounds. */
    height: isResizing
      ? percent
      : `clamp(${MIN_HEIGHT}px, ${percent}, 100% - ${MIN_REMAINING}px)`,
    handle,
  }
}

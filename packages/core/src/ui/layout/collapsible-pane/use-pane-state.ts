'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { useContainerSize } from '#ui/shared/use-container-size.js'
import { readLocalStorage, writeLocalStorage } from '#utils/local-storage.js'

import { useResize } from '../resize/use-resize.js'

/** Height of the header alone, which a drag of the folded pane starts from. */
const FOLDED_HEIGHT = 37

interface PaneState {
  /** Share of the column's height the open pane takes. */
  share: number
  open: boolean
}

export interface PaneOptions {
  defaultShare: number
  minHeight: number
  /** Height that stays for the content above the pane. */
  minRemaining: number
  /** Remembers the height and whether the pane is open in local storage under this key. */
  storageKey?: string
}

const STORED_STATE = /^(0\.\d+) (open|closed)$/u

function storedState(key: string | undefined, fallback: PaneState) {
  const stored = STORED_STATE.exec(key ? (readLocalStorage(key) ?? '') : '')
  if (!stored) return fallback
  return { share: Number(stored[1]), open: stored[2] === 'open' }
}

/** Keeps a pane's height as a share of its column, so it follows the window. */
export function usePaneState({
  defaultShare,
  minHeight,
  minRemaining,
  storageKey,
}: PaneOptions) {
  const [state, setState] = useState(() =>
    storedState(storageKey, { share: defaultShare, open: true }),
  )
  const columnRef = useRef<HTMLElement>(null)
  const column = useContainerSize(columnRef)?.height ?? 0
  const maxHeight = Math.max(minHeight, column - minRemaining)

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

  const resize = useResize({
    position: 'bottom',
    defaultSize: defaultShare * column,
    minSize: minHeight,
    maxSize: maxHeight,
    size: state.share * column,
    onSizeChange: setHeight,
    collapsedSize: FOLDED_HEIGHT,
    collapsed: !state.open,
    onCollapsedChange: setCollapsed,
  })
  const { isResizing } = resize

  useEffect(() => {
    if (!storageKey || isResizing) return
    writeLocalStorage(
      storageKey,
      `${state.share} ${state.open ? 'open' : 'closed'}`,
    )
  }, [storageKey, state, isResizing])

  const paneRef = useCallback((pane: HTMLElement | null) => {
    columnRef.current = pane?.parentElement ?? null
  }, [])

  const percent = `${state.share * 100}%`
  return {
    paneRef,
    open: state.open,
    setOpen,
    isResizing,
    /** The open pane's height for CSS; a drag may pull it past its bounds. */
    height: isResizing
      ? percent
      : `clamp(${minHeight}px, ${percent}, 100% - ${minRemaining}px)`,
    handle: {
      position: 'bottom',
      handleProps: resize.handleProps,
      size: resize.size,
      minSize: minHeight,
      maxSize: maxHeight,
    } as const,
  }
}

'use client'

import { type CSSProperties, type ReactNode, useMemo } from 'react'

import { Collapsible } from '@base-ui/react/collapsible'

import { Panel } from '#ui/panel'

import { ResizeHandle } from '../resize/resize-handle.js'
import styles from './collapsible-pane.module.css'
import { usePaneState } from './use-pane-state.js'

export interface CollapsiblePaneProps {
  /** Heads the pane and folds it. */
  title: ReactNode
  /** Actions at the end of the header, also while the pane is folded. */
  suffix?: ReactNode
  /** Accessible name of the resize handle. */
  label: string
  /** Share of the column's height until resized. */
  defaultShare?: number
  minHeight?: number
  /** Height that stays for the content above the pane. */
  minRemaining?: number
  /** Remembers the height and whether the pane is open in local storage under this key. */
  storageKey?: string
  /** Mounts while the pane is open and scrolls on its own. */
  children: ReactNode
}

/**
 * The lower part of a flex column. Its header folds it, and dragging its top
 * edge or the arrow keys resize it; a drag far below the smallest height folds
 * it too.
 */
export function CollapsiblePane({
  title,
  suffix,
  label,
  defaultShare = 0.45,
  minHeight = 120,
  minRemaining = 120,
  storageKey,
  children,
}: CollapsiblePaneProps) {
  const { paneRef, open, setOpen, height, isResizing, handle } = usePaneState({
    defaultShare,
    minHeight,
    minRemaining,
    storageKey,
  })
  const style = useMemo(
    () => ({ '--pane-height': height }) as CSSProperties,
    [height],
  )
  return (
    <div
      ref={paneRef}
      className={styles['pane']}
      style={style}
      data-open={open || undefined}
      data-resizing={isResizing || undefined}
    >
      <Panel.Root
        collapsible
        open={open}
        onOpenChange={setOpen}
        className={styles['panel']}
      >
        <Panel.Header title={title} suffix={suffix} />
        <Collapsible.Panel className={styles['content']}>
          {children}
        </Collapsible.Panel>
      </Panel.Root>
      <ResizeHandle {...handle} label={label} />
    </div>
  )
}

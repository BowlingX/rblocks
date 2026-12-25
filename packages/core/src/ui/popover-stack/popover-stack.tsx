'use client'

import { type ReactNode, use, useLayoutEffect, useMemo, useState } from 'react'

import {
  GoBackRefContext,
  PopoverStackContainerContext,
  PopoverStackContext,
} from './popover-stack-context.js'
import { FIRST_PAGE, createPopoverStackStore } from './popover-stack-store.js'
import styles from './popover-stack.module.css'
import { StackPage } from './stack-page.js'

export interface PopoverStackProps {
  /** Names the first page for assistive technology and in the back button of the page above it. */
  label: string
  /** The first page. Any `PopoverStackLayer` in it opens on top; pages below stay mounted and keep their state. */
  children: ReactNode
}

/**
 * Pages in one popover: a page opened on top slides in, going back slides it
 * out, and the popup's height follows the page that shows. Each page brings
 * its own `Panel` with a `PopoverStackBack` in its header.
 */
export function PopoverStack({ label, children }: PopoverStackProps) {
  const [store] = useState(createPopoverStackStore)
  const [container, setContainer] = useState<HTMLElement | null>(null)
  const page = useMemo(() => ({ id: FIRST_PAGE, label, back: null }), [label])
  const goBackRef = use(GoBackRefContext)
  useLayoutEffect(() => {
    if (!goBackRef) return
    goBackRef.current = store.back
    return () => {
      goBackRef.current = null
    }
  }, [goBackRef, store])

  return (
    <PopoverStackContext value={store}>
      <PopoverStackContainerContext value={container}>
        <div ref={setContainer} className={styles['stack']}>
          <StackPage page={page}>{children}</StackPage>
        </div>
      </PopoverStackContainerContext>
    </PopoverStackContext>
  )
}

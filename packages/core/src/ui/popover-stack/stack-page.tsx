'use client'

import {
  type FocusEvent,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useLayoutEffect,
  useRef,
} from 'react'

import { useStore } from 'zustand'

import type { PopoverStackStore } from './popover-stack-store.js'

import { firstField } from './first-field.js'
import { registerPage } from './page-around.js'
import {
  PopoverStackContext,
  StackPageContext,
  type StackPageValue,
} from './popover-stack-context.js'
import styles from './popover-stack.module.css'

export const SLIDE_MS = 320

/** Keeps the stack as tall as `page`: gliding there while pages slide, at once when its content changes later. */
function followHeight(page: HTMLElement) {
  const stack = page.parentElement!
  const update = () => {
    stack.style.height = `${page.offsetHeight}px`
  }
  stack.dataset['sliding'] = ''
  update()
  const timer = setTimeout(() => {
    delete stack.dataset['sliding']
  }, SLIDE_MS)
  const observer = new ResizeObserver(update)
  observer.observe(page)
  return () => {
    clearTimeout(timer)
    observer.disconnect()
  }
}

/** Moves focus into a page that opens on another and back to where it was in a page that shows again. */
function usePageFocus(
  store: PopoverStackStore,
  page: RefObject<HTMLElement | null>,
  current: boolean,
) {
  const lastFocused = useRef<HTMLElement>(null)
  const waited = useRef(false)

  useLayoutEffect(() => {
    if (!current) {
      waited.current = true
      return
    }
    if (!waited.current || store.isLed()) return
    const previous = lastFocused.current
    const target = previous?.isConnected
      ? previous
      : (firstField(page.current!) ?? page.current!)
    target.focus({ preventScroll: true })
  }, [current, page, store])

  return useCallback((event: FocusEvent<HTMLElement>) => {
    if (event.currentTarget.contains(event.target)) {
      lastFocused.current = event.target
    }
  }, [])
}

interface StackPageProps {
  page: StackPageValue
  children: ReactNode
}

export function StackPage({ page, children }: StackPageProps) {
  const { id, label } = page
  const store = use(PopoverStackContext)!
  const elementRef = useRef<HTMLDivElement>(null)
  const position = useStore(
    store.positions,
    (positions) => positions.get(id) ?? 'above',
  )
  const current = position === 'current'

  useLayoutEffect(
    () => (current ? followHeight(elementRef.current!) : undefined),
    [current],
  )
  useLayoutEffect(() => {
    registerPage(elementRef.current!, store, id)
    return () => store.forget(id)
  }, [store, id])
  const handleFocus = usePageFocus(store, elementRef, current)

  return (
    <section
      ref={elementRef}
      aria-label={label}
      tabIndex={-1}
      inert={!current}
      className={styles['page']}
      data-popover-page=""
      data-position={position}
      onFocus={handleFocus}
    >
      <StackPageContext value={page}>{children}</StackPageContext>
    </section>
  )
}

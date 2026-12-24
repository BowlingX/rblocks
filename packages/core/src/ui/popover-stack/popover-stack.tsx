'use client'

import {
  type FocusEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react'

import { useExitTransition } from '#ui/transition'

import {
  PopoverStackBackContext,
  type PopoverStackBackTarget,
} from './popover-stack-context.js'
import styles from './popover-stack.module.css'

const SLIDE_MS = 320

const FIRST_FIELD =
  ':is(input, select, textarea, button, [contenteditable], [tabindex]):not(:disabled, [type="hidden"], [tabindex="-1"], [data-stack-back])'

export interface PopoverStackPage {
  key: string
  /** Names the page for assistive technology and in the back button of the page above it. */
  label: string
  content: ReactNode
}

export interface PopoverStackProps {
  /** The open pages, the one that shows last. Pages below it stay mounted and keep their state. */
  pages: readonly PopoverStackPage[]
  /** Fires from a page's `PopoverStackBack`; closes the last page. */
  onBack: () => void
}

type PagePosition = 'below' | 'current' | 'above'

const keyOf = (page: PopoverStackPage) => page.key

/** Keeps the stack as tall as `page`. */
function followHeight(page: HTMLElement) {
  const stack = page.parentElement!
  const update = () => {
    stack.style.height = `${page.offsetHeight}px`
  }
  update()
  const observer = new ResizeObserver(update)
  observer.observe(page)
  return () => observer.disconnect()
}

interface StackItem extends PopoverStackPage {
  /** Null for the first page, which neither slides in nor leads back. */
  back: PopoverStackBackTarget | null
}

/** Moves focus into a page that opens on another and back to where it was in a page that shows again. */
function usePageFocus(
  page: RefObject<HTMLElement | null>,
  current: boolean,
  first: boolean,
) {
  const lastFocused = useRef<HTMLElement>(null)
  const opensStack = useRef(first)

  useLayoutEffect(() => {
    if (!current) {
      opensStack.current = false
      return
    }
    if (opensStack.current) return
    const previous = lastFocused.current
    const target = previous?.isConnected
      ? previous
      : (page.current!.querySelector<HTMLElement>(FIRST_FIELD) ?? page.current!)
    target.focus({ preventScroll: true })
  }, [current, page])

  return useCallback((event: FocusEvent<HTMLElement>) => {
    if (event.currentTarget.contains(event.target)) {
      lastFocused.current = event.target
    }
  }, [])
}

interface StackPageProps {
  page: StackItem
  position: PagePosition
}

function StackPage({ page, position }: StackPageProps) {
  const { label, content, back } = page
  const elementRef = useRef<HTMLDivElement>(null)
  const current = position === 'current'

  useLayoutEffect(
    () => (current ? followHeight(elementRef.current!) : undefined),
    [current],
  )
  const handleFocus = usePageFocus(elementRef, current, back === null)

  return (
    <section
      ref={elementRef}
      aria-label={label}
      tabIndex={-1}
      inert={!current}
      className={styles['page']}
      data-position={position}
      data-pushed={back ? '' : undefined}
      onFocus={handleFocus}
    >
      <PopoverStackBackContext value={back}>{content}</PopoverStackBackContext>
    </section>
  )
}

/**
 * Pages in one popover: a page opened on top slides in, going back slides it
 * out, and the popup's height follows the page that shows. Each page brings
 * its own `Panel` with a `PopoverStackBack` in its header.
 */
export function PopoverStack({ pages, onBack }: PopoverStackProps) {
  const items = useMemo(
    () =>
      pages.map((page, index): StackItem => {
        const below = pages[index - 1]
        return { ...page, back: below ? { label: below.label, onBack } : null }
      }),
    [pages, onBack],
  )
  const { entries } = useExitTransition(items, { keyOf, exitMs: SLIDE_MS })
  const currentKey = pages.at(-1)?.key

  const positionOf = (key: string, exiting: boolean): PagePosition => {
    if (exiting) return 'above'
    return key === currentKey ? 'current' : 'below'
  }

  return (
    <div className={styles['stack']}>
      {entries.map(({ key, item, phase }) => (
        <StackPage
          key={key}
          page={item}
          position={positionOf(key, phase === 'exiting')}
        />
      ))}
    </div>
  )
}

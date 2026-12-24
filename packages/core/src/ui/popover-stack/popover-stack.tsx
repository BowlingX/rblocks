'use client'

import {
  type FocusEvent,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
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

/** Moves focus into a page that opens and back to where it was in a page that shows again. */
function usePageFocus(currentKey: string | undefined) {
  const elements = useRef(new Map<string, HTMLElement>())
  const lastFocused = useRef(new Map<string, HTMLElement>())
  const shownKey = useRef(currentKey)

  const register = useCallback((key: string, element: HTMLElement) => {
    const known = elements.current
    const focused = lastFocused.current
    known.set(key, element)
    return () => {
      known.delete(key)
      focused.delete(key)
    }
  }, [])

  const rememberFocus = useCallback((key: string, target: HTMLElement) => {
    lastFocused.current.set(key, target)
  }, [])

  useLayoutEffect(() => {
    if (currentKey === undefined || shownKey.current === currentKey) return
    shownKey.current = currentKey
    const page = elements.current.get(currentKey)
    if (!page) return
    const previous = lastFocused.current.get(currentKey)
    const target = previous?.isConnected
      ? previous
      : (page.querySelector<HTMLElement>(FIRST_FIELD) ?? page)
    target.focus({ preventScroll: true })
  }, [currentKey])

  return { register, rememberFocus }
}

interface StackPageProps {
  page: PopoverStackPage
  position: PagePosition
  /** Whether the page opened after the stack did, so it slides in. */
  pushed: boolean
  back: PopoverStackBackTarget | undefined
  register: (key: string, element: HTMLElement) => () => void
  onFocus: (key: string, target: HTMLElement) => void
}

function StackPage({
  page,
  position,
  pushed,
  back,
  register,
  onFocus,
}: StackPageProps) {
  const { key, label, content } = page
  const elementRef = useRef<HTMLDivElement>(null)
  const current = position === 'current'

  useLayoutEffect(() => register(key, elementRef.current!), [key, register])
  useLayoutEffect(
    () => (current ? followHeight(elementRef.current!) : undefined),
    [current],
  )

  const handleFocus = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      if (event.currentTarget.contains(event.target)) onFocus(key, event.target)
    },
    [key, onFocus],
  )

  return (
    <section
      ref={elementRef}
      aria-label={label}
      tabIndex={-1}
      inert={!current}
      className={styles['page']}
      data-position={position}
      data-pushed={pushed ? '' : undefined}
      onFocus={handleFocus}
    >
      <PopoverStackBackContext value={back ?? null}>
        {content}
      </PopoverStackBackContext>
    </section>
  )
}

function useBackTargets(
  pages: readonly PopoverStackPage[],
  onBack: () => void,
) {
  return useMemo(() => {
    const over = pages.map(({ label }) => ({ label, onBack }))
    return {
      targets: new Map(pages.map(({ key }, index) => [key, over[index - 1]])),
      // A page sliding out keeps its button; what shows now was below it.
      closing: over.at(-1),
    }
  }, [pages, onBack])
}

/**
 * Pages in one popover: a page opened on top slides in, going back slides it
 * out, and the popup's height follows the page that shows. Each page brings
 * its own `Panel` with a `PopoverStackBack` in its header.
 */
export function PopoverStack({ pages, onBack }: PopoverStackProps) {
  const currentKey = pages.at(-1)?.key
  const [firstKey] = useState(() => pages[0]?.key)
  const { entries } = useExitTransition(pages, { keyOf, exitMs: SLIDE_MS })
  const { register, rememberFocus } = usePageFocus(currentKey)
  const { targets, closing } = useBackTargets(pages, onBack)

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
          pushed={key !== firstKey}
          back={phase === 'exiting' ? closing : targets.get(key)}
          register={register}
          onFocus={rememberFocus}
        />
      ))}
    </div>
  )
}

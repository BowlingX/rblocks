'use client'

import {
  type ReactNode,
  memo,
  use,
  useDeferredValue,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'

import { createPortal } from 'react-dom'

import { useExitTransition } from '#ui/transition'

import type { PopoverStackStore } from './popover-stack-store.js'

import {
  PopoverStackContainerContext,
  PopoverStackContext,
  StackPageContext,
  type StackPageValue,
} from './popover-stack-context.js'
import { SLIDE_MS, StackPage } from './stack-page.js'

const OPEN = ['page'] as const
const CLOSED = [] as const
const EXIT = { keyOf: (key: string) => key, exitMs: SLIDE_MS }

/** Runs `callback` once the browser has laid out and painted what was just rendered. */
function afterPaint(callback: () => void) {
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(callback)
  })
  return () => cancelAnimationFrame(frame)
}

/** Opens the page once it is laid out, at once while the stack holds and nothing slides. */
function useOpenPage(
  store: PopoverStackStore,
  id: string,
  below: StackPageValue,
  onBack: (() => void) | undefined,
  mounted: boolean,
) {
  const goBack = useEffectEvent(() => onBack?.())
  const from = below.id
  useLayoutEffect(() => {
    if (!mounted) return
    const show = () => store.open(id, { from, onBack: () => goBack() })
    let cancel = () => {}
    if (store.isHeld()) show()
    else cancel = afterPaint(show)
    return () => {
      cancel()
      store.close(id)
    }
  }, [store, id, from, mounted])
}

/** Stops following the caller once the page closes, so that nothing renders while it slides out. */
const PageContent = memo(
  function InnerPageContent({
    children,
  }: {
    open: boolean
    children: ReactNode
  }) {
    return children
  },
  (_, next) => !next.open,
)

export interface PopoverStackLayerProps {
  /** Id for `isOpen` of `usePopoverStack`; generated without it. */
  id?: string
  open: boolean
  /** Names the page for assistive technology and in the back button of the page above it. */
  label: string
  /** Closes the page: its back button or Escape was pressed. */
  onBack: () => void
  /** Stays on the page whatever people press, e.g. while it submits. */
  locked?: boolean
  /** Mounts when the page opens and unmounts once it has slid out. */
  children: ReactNode
}

/**
 * A page on top of the one it is rendered in, anywhere below a `PopoverStack`.
 * Its content renders out of sight without blocking; the page slides in once
 * it is laid out.
 */
export function PopoverStackLayer(props: PopoverStackLayerProps) {
  const [hasOpened, setHasOpened] = useState(props.open)
  if (props.open && !hasOpened) setHasOpened(true)
  return hasOpened ? <OpenedLayer {...props} /> : null
}

function useStackAround() {
  const store = use(PopoverStackContext)
  const below = use(StackPageContext)
  if (!store || !below) {
    throw new Error('PopoverStackLayer must be used within a PopoverStack')
  }
  return { store, below }
}

function OpenedLayer({
  id: givenId,
  open,
  label,
  onBack,
  locked = false,
  children,
}: PopoverStackLayerProps) {
  const { store, below } = useStackAround()
  const generatedId = useId()
  const id = givenId ?? generatedId
  const container = use(PopoverStackContainerContext)
  const prepared = useDeferredValue(open, false)
  const mounted = open && prepared && container !== null
  const { entries } = useExitTransition<string>(mounted ? OPEN : CLOSED, EXIT)
  const belowLabel = below.label
  const page = useMemo(
    () => ({
      id,
      label,
      back: { label: belowLabel, onBack, disabled: locked },
    }),
    [id, label, belowLabel, onBack, locked],
  )
  useOpenPage(store, id, below, locked ? undefined : onBack, mounted)

  if (!container || entries.length === 0) return null
  return createPortal(
    <StackPage page={page}>
      <PageContent open={open}>{children}</PageContent>
    </StackPage>,
    container,
  )
}

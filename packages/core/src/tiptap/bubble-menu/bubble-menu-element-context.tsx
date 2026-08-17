'use client'

import {
  type ReactNode,
  type RefObject,
  createContext,
  useContext,
  useMemo,
} from 'react'

const BubbleMenuElementContext =
  createContext<RefObject<HTMLElement | null> | null>(null)

/** The menu's own element, or null outside a bubble menu. */
export function useBubbleMenuElementRef() {
  return useContext(BubbleMenuElementContext)
}

/**
 * Portal props aiming a popup into the menu, so `hide()` — which detaches the
 * menu element — takes the popup down with it instead of orphaning it.
 */
export function useBubbleMenuPortalProps() {
  const container = useBubbleMenuElementRef()
  return useMemo(() => (container ? { container } : undefined), [container])
}

const MENU_POSITIONER_PROPS = { positionMethod: 'fixed' } as const

export function useBubbleMenuPositionerProps<T extends object>(base?: T) {
  const inMenu = !!useBubbleMenuElementRef()
  return useMemo(
    () => (inMenu ? { ...base, ...MENU_POSITIONER_PROPS } : base),
    [base, inMenu],
  )
}

export function BubbleMenuElementProvider({
  elementRef,
  children,
}: {
  elementRef: RefObject<HTMLElement | null>
  children: ReactNode
}) {
  return (
    <BubbleMenuElementContext value={elementRef}>
      {children}
    </BubbleMenuElementContext>
  )
}

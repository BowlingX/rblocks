'use client'

import {
  type ReactNode,
  type RefObject,
  createContext,
  useContext,
} from 'react'

const BubbleMenuElementContext =
  createContext<RefObject<HTMLElement | null> | null>(null)

/**
 * The menu's own element, for portalling a popup into it. `hide()` removes
 * that element from the document, taking any anchor inside it with it, and
 * every guard that decides to hide asks whether focus is still within it.
 */
export function useBubbleMenuElementRef() {
  return useContext(BubbleMenuElementContext)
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

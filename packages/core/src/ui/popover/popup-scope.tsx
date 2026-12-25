import { type ReactNode, type RefObject, createContext, use } from 'react'

import { type GoBack, PopoverStackBoundary } from '#ui/popover-stack'

const PopupElementContext = createContext<HTMLElement | null>(null)

/**
 * Returns the popup element when the caller is rendered inside a popover
 * popup. Useful for portalling things (e.g. richtext bubble menus) into the
 * popup so they don't count as outside-press for Base UI's dismiss logic.
 */
export function useFormPopupElement() {
  return use(PopupElementContext)
}

interface PopupScopeProps {
  /** The popup, where `useFormPopupElement` is to find it. */
  element?: HTMLElement | null
  /** Receives how a stack in the popup goes back a page. */
  goBackRef?: RefObject<GoBack | null>
  children: ReactNode
}

/** Keeps the content of a popup, dialog or drawer apart from the popover it may have opened from. */
export function PopupScope({
  element = null,
  goBackRef,
  children,
}: PopupScopeProps) {
  return (
    <PopupElementContext value={element}>
      <PopoverStackBoundary goBackRef={goBackRef}>
        {children}
      </PopoverStackBoundary>
    </PopupElementContext>
  )
}

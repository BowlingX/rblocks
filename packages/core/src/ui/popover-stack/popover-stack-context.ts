import { type RefObject, createContext, use } from 'react'

import type { PopoverStackStore } from './popover-stack-store.js'

export interface StackPageValue {
  id: string
  label: string
  /** The page below; null for the first page, which leads nowhere back. */
  back: { label: string; onBack: () => void; disabled: boolean } | null
}

export const PopoverStackContext = createContext<PopoverStackStore | null>(null)

/** The element pages render into; null until the stack has mounted. */
export const PopoverStackContainerContext = createContext<HTMLElement | null>(
  null,
)

/** The page around the caller; null outside a stack. */
export const StackPageContext = createContext<StackPageValue | null>(null)

/** Goes back a page of the stack in a popover; false on its first page. */
export type GoBack = () => boolean

/** Where a stack leaves how the popover around it goes back a page. */
export const GoBackRefContext = createContext<RefObject<GoBack | null> | null>(
  null,
)

/** The stack around the caller, which opens what belongs to it as a page; null outside one. */
export function usePopoverStack() {
  return use(PopoverStackContext)
}

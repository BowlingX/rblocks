import { createContext } from 'react'

export interface PopoverStackBackTarget {
  /** Label of the page below. */
  label: string
  onBack: () => void
}

/** Where the back button of a page leads; null on the first page and outside a stack. */
export const PopoverStackBackContext =
  createContext<PopoverStackBackTarget | null>(null)

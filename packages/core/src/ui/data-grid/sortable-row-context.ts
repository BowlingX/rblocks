import { type HTMLAttributes, createContext } from 'react'

/** Props of a sortable row's drag handle: its dnd-kit listeners, attributes and activator ref. */
export type SortableHandleProps = HTMLAttributes<HTMLButtonElement> & {
  ref: (element: HTMLElement | null) => void
  disabled: boolean
}

export const SortableRowContext = createContext<SortableHandleProps | null>(
  null,
)

import { type HTMLAttributes, createContext } from 'react'

export type SortableHandleProps = HTMLAttributes<HTMLButtonElement> & {
  ref: (element: HTMLElement | null) => void
  disabled: boolean
}

export const SortableRowContext = createContext<SortableHandleProps | null>(
  null,
)

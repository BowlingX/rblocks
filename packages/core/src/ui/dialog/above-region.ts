import { createContext } from 'react'

/** The popup's slot above its surface; null until mounted, undefined outside a dialog. */
export const AboveRegion = createContext<HTMLElement | null | undefined>(
  undefined,
)

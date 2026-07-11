import type { ReactNode } from 'react'

/**
 * Generic configuration to control certain ui/behavior of the form and it's widgets
 */
export interface FormContextType {
  /** The position of the first popover level */
  popoverPosition?: 'left' | 'bottom'

  /** if true, will render root fields without any visual gap (useful when nesting in another Panel) */
  disableRootGap?: boolean

  /** if true, renders the root object's fields without the Panel wrapper (no header/border chrome) */
  plainRoot?: boolean

  /** rendered before the root object's title (e.g. a back button) */
  rootHeaderPrefix?: ReactNode
}

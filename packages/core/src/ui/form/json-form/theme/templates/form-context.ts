import type { ReactNode } from 'react'

import type { FieldPathList } from '@rjsf/utils'

/**
 * Generic configuration to control certain ui/behavior of the form and it's widgets
 */
export interface FormContextType {
  /** Use nonmodal, fixed selects for forms inside floating public-site controls. */
  selectModal?: boolean
  selectPositionMethod?: 'absolute' | 'fixed'
  /** The position of the first popover level */
  popoverPosition?: 'left' | 'bottom'

  /** if true, will render root fields without any visual gap (useful when nesting in another Panel) */
  disableRootGap?: boolean

  /** if true, renders the root object's fields without the Panel wrapper (no header/border chrome) */
  plainRoot?: boolean

  /** rendered before the root object's title (e.g. a back button) */
  rootHeaderPrefix?: ReactNode

  /** rendered at the end of the root object's header (e.g. a close button) */
  rootHeaderSuffix?: ReactNode

  /** folds the root panel on its header, starting closed; `rootChildren` fold away with the fields */
  rootCollapsed?: boolean

  /** the form's own children (e.g. its actions), rendered inside the collapsible root panel */
  rootChildren?: ReactNode

  /** where errors without a field land: inside the root panel body (default) or above the panel */
  rootErrorsPlacement?: 'inside' | 'above'

  /** pushes a canonical value into the form's internal state via RJSF's public setFieldValue */
  setFieldValue?: (path: FieldPathList, value: unknown) => void
}

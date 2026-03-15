/**
 * Generic configuration to control certain ui/behavior of the form and it's widgets
 */
export interface FormContextType {
  /** The position of the first popover level */
  popoverPosition?: 'left' | 'bottom'

  /** if true, will render root fields without any visual gap (useful when nesting in another Panel) */
  disableRootGap?: boolean
}

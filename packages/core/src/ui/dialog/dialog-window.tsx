'use client'

import type { ComponentProps, ReactNode } from 'react'

import { Backdrop } from './dialog-backdrop.js'
import { Popup } from './dialog-popup.js'
import { Portal } from './dialog-portal.js'

interface DialogWindowProps extends ComponentProps<typeof Popup> {
  /** Pass-through props for `Dialog.Portal` */
  portalProps?: ComponentProps<typeof Portal>
  /** Pass-through props for `Dialog.Backdrop` */
  backdropProps?: ComponentProps<typeof Backdrop>
  children?: ReactNode
}

/**
 * Convenience composition that renders `Portal`, `Backdrop`, and `Popup`
 * together. Use the sublayers directly if you need finer control.
 */
export function Window({
  portalProps,
  backdropProps,
  children,
  ...popupProps
}: DialogWindowProps) {
  return (
    <Portal {...portalProps}>
      <Backdrop {...backdropProps} />
      <Popup {...popupProps}>{children}</Popup>
    </Portal>
  )
}

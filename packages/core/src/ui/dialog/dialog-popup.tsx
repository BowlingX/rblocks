'use client'

import type { ComponentProps, ReactNode } from 'react'

import type { VariantProps } from 'cva'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'

import { PopupSurface } from './dialog-popup-surface.js'
import { popup } from './dialog-popup-variants.js'

type PopupVariants = VariantProps<typeof popup>

interface DialogPopupProps
  extends ComponentProps<typeof BaseDialog.Popup>, PopupVariants {
  children?: ReactNode
}

export function Popup({
  size,
  className,
  children,
  ...rest
}: DialogPopupProps) {
  return (
    <BaseDialog.Popup {...rest} className={popup({ size, class: className })}>
      <PopupSurface>{children}</PopupSurface>
    </BaseDialog.Popup>
  )
}

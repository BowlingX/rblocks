'use client'

import type { ComponentProps, ReactNode } from 'react'

import type { VariantProps } from 'cva'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'

import { popup } from './dialog-popup-variants.js'
import styles from './styles.module.css'

type PopupVariants = VariantProps<typeof popup>

interface DialogPopupProps
  extends ComponentProps<typeof BaseDialog.Popup>, PopupVariants {
  children?: ReactNode
}

export function Popup({
  size,
  variant,
  overflow,
  className,
  children,
  ...rest
}: DialogPopupProps) {
  return (
    <BaseDialog.Popup
      {...rest}
      className={popup({ size, variant, overflow, class: className })}
    >
      <div className={styles['content']}>{children}</div>
    </BaseDialog.Popup>
  )
}

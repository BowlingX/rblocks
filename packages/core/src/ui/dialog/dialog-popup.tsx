'use client'

import type { ComponentProps, ReactNode } from 'react'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { cva, type VariantProps } from 'cva'

import styles from './styles.module.css'

const popup = cva({
  base: styles['popup'],
  variants: {
    size: {
      sm: styles['sm'],
      md: styles['md'],
      lg: styles['lg'],
      xl: styles['xl'],
    },
    variant: {
      surface: '',
      bare: styles['bare'],
    },
    overflow: {
      clip: '',
      visible: styles['overflowVisible'],
    },
  },
  defaultVariants: {
    size: 'md',
    variant: 'surface',
    overflow: 'clip',
  },
})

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

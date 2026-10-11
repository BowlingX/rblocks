'use client'

import type { ComponentProps } from 'react'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'

import { backdrop } from '#ui/shared/backdrop.js'

export function Backdrop({
  className,
  ...rest
}: ComponentProps<typeof BaseDialog.Backdrop>) {
  return (
    <BaseDialog.Backdrop
      forceRender
      className={backdrop({ className })}
      {...rest}
    />
  )
}

'use client'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'

import { Alert, type AlertProps } from '#ui/alert'

export type DialogBannerProps = Pick<
  AlertProps,
  'variant' | 'title' | 'children'
>

export function Banner({ variant, title, children }: DialogBannerProps) {
  return (
    <BaseDialog.Description
      render={
        <Alert variant={variant} title={title} layout="banner" live={false} />
      }
    >
      {children}
    </BaseDialog.Description>
  )
}

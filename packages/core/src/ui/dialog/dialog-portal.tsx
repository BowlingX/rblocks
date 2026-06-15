'use client'

import type { ComponentProps } from 'react'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'

import { usePortalContainer } from '#ui/theme'

export function Portal({
  container,
  ...rest
}: ComponentProps<typeof BaseDialog.Portal>) {
  const defaultContainer = usePortalContainer()
  return (
    <BaseDialog.Portal container={container ?? defaultContainer} {...rest} />
  )
}

'use client'

import type { ComponentProps } from 'react'

import { Toast as BaseToast } from '@base-ui/react/toast'

import { usePortalContainer } from '#ui/theme'

export function Portal({
  container,
  ...rest
}: ComponentProps<typeof BaseToast.Portal>) {
  const defaultContainer = usePortalContainer()
  return (
    <BaseToast.Portal container={container ?? defaultContainer} {...rest} />
  )
}

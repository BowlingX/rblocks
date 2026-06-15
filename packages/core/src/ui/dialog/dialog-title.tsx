'use client'

import type { ComponentProps } from 'react'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'

export function Title(props: ComponentProps<typeof BaseDialog.Title>) {
  return <BaseDialog.Title {...props} />
}

export function Description(
  props: ComponentProps<typeof BaseDialog.Description>,
) {
  return <BaseDialog.Description {...props} />
}

export function Close(props: ComponentProps<typeof BaseDialog.Close>) {
  return <BaseDialog.Close {...props} />
}

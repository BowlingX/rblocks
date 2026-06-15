'use client'

import type { ComponentProps } from 'react'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'

export function Root(props: ComponentProps<typeof BaseDialog.Root>) {
  return <BaseDialog.Root {...props} />
}

'use client'

import type { ComponentProps } from 'react'

import { Progress as BaseProgress } from '@base-ui/react/progress'

export function Root(props: ComponentProps<typeof BaseProgress.Root>) {
  return <BaseProgress.Root {...props} />
}

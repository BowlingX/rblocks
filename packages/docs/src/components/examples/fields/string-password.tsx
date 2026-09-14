'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import { currentPassword } from './string-password-snippet'

export function PasswordStringExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ value: currentPassword })),
    [],
  )
  return <PreviewCard {...form} />
}

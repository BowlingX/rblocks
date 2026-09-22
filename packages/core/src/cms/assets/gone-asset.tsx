'use client'

import type { ComponentProps } from 'react'

import { ImageOff } from 'lucide-react'
import { useIntl } from 'react-intl'

import { VisuallyHidden } from '#ui/visually-hidden'

import { messages } from './gone-asset.lang.js'

interface GoneAssetProps extends ComponentProps<'span'> {
  /** Icon only; the label is read out and shown on hover. */
  compact?: boolean
}

/** The notice standing in for an asset the library no longer holds. */
export function GoneAsset({ compact = false, ...rest }: GoneAssetProps) {
  const label = useIntl().formatMessage(messages.assetGone)
  return (
    <span title={compact ? label : undefined} {...rest}>
      <ImageOff aria-hidden />
      {compact ? <VisuallyHidden>{label}</VisuallyHidden> : label}
    </span>
  )
}

'use client'

import { use } from 'react'

import { ChevronLeft } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'

import { PopoverStackBackContext } from './popover-stack-context.js'
import { messages } from './popover-stack.lang.js'
import styles from './popover-stack.module.css'

interface PopoverStackBackProps {
  disabled?: boolean
}

/** Back button for the header of a `PopoverStack` page; renders nothing on the first page. */
export function PopoverStackBack({ disabled }: PopoverStackBackProps) {
  const intl = useIntl()
  const target = use(PopoverStackBackContext)
  if (!target) return null
  return (
    <IconButton
      data-stack-back=""
      className={styles['back']}
      aria-label={intl.formatMessage(messages.back, { page: target.label })}
      disabled={disabled}
      onClick={target.onBack}
    >
      <ChevronLeft />
    </IconButton>
  )
}

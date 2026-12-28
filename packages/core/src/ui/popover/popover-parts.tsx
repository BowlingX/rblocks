import type { ReactNode } from 'react'

import { Popover as BasePopover } from '@base-ui/react/popover'

import { ArrowSvg } from '#ui/shared/icons'
import { inlineRow } from '#ui/shared/inline-row.js'
import { popupArrow } from '#ui/shared/popup-arrow.js'

import styles from './styles.module.css'

export function PopoverArrow() {
  return (
    <BasePopover.Arrow className={popupArrow()}>
      <ArrowSvg />
    </BasePopover.Arrow>
  )
}

interface PopoverTitleProps {
  children?: ReactNode
  /** Controls at the end of the title's row */
  action?: ReactNode
}

export function PopoverTitle({ children, action }: PopoverTitleProps) {
  if (!children) return null
  const title = (
    <BasePopover.Title className={styles['title']}>
      {children}
    </BasePopover.Title>
  )
  if (!action) return title
  return (
    <div className={inlineRow({ spread: true })}>
      {title}
      {action}
    </div>
  )
}

export function PopoverDescription({ children }: { children?: ReactNode }) {
  if (!children) return null
  return (
    <BasePopover.Description className={styles['description']}>
      {children}
    </BasePopover.Description>
  )
}

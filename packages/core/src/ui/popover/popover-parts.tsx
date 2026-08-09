import type { ReactNode } from 'react'

import { Popover as BasePopover } from '@base-ui/react/popover'

import { ArrowSvg } from '#ui/shared/icons'
import { popupArrow } from '#ui/shared/popup-arrow.js'

import styles from './styles.module.css'

export function PopoverArrow() {
  return (
    <BasePopover.Arrow className={popupArrow()}>
      <ArrowSvg />
    </BasePopover.Arrow>
  )
}

export function PopoverTitle({ children }: { children?: ReactNode }) {
  if (!children) return null
  return (
    <BasePopover.Title className={styles['title']}>
      {children}
    </BasePopover.Title>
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

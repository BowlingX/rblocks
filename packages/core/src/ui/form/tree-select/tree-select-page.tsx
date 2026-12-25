'use client'

import type { ReactNode } from 'react'

import { Panel } from '#ui/panel'
import { PopoverStackBack, PopoverStackLayer } from '#ui/popover-stack'

import type { TreeSelectSurfaceProps } from './tree-select-popup.js'

import styles from './styles.module.css'

interface TreeSelectPageProps extends TreeSelectSurfaceProps {
  open: boolean
  onClose: () => void
  children: ReactNode
}

/** The tree as a page of the popover the field is in. */
export function TreeSelectPage({
  open,
  onClose,
  surfaceRef,
  onFocus,
  onBlur,
  label,
  children,
}: TreeSelectPageProps) {
  return (
    <PopoverStackLayer open={open} label={label} onBack={onClose}>
      <Panel.Root ref={surfaceRef} onFocus={onFocus} onBlur={onBlur}>
        <Panel.Header title={label} prefix={<PopoverStackBack />} />
        <div className={styles['page']} data-panel="">
          {children}
        </div>
      </Panel.Root>
    </PopoverStackLayer>
  )
}

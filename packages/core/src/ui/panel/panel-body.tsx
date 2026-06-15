'use client'

import type { ComponentProps, ReactNode } from 'react'

import { Collapsible } from '@base-ui/react/collapsible'
import { cx } from 'cva'

import { surfaceBody, type SurfaceBodyProps } from '#ui/surface'

import baseStyles from '../shared/collapsible-base.module.css'
import { usePanelContext } from './panel-context.js'
import styles from './styles.module.css'

export interface PanelBodyProps
  extends SurfaceBodyProps, ComponentProps<'div'> {
  /** The body content */
  children: ReactNode
}

function PanelBodyCollapsible({
  children,
  className,
  gap,
  ...rest
}: PanelBodyProps) {
  return (
    <Collapsible.Panel className={cx(baseStyles['panel'], styles['panel'])}>
      <div
        className={surfaceBody({ gap, className: [styles['body'], className] })}
        {...rest}
      >
        {children}
      </div>
    </Collapsible.Panel>
  )
}

function PanelBodyStatic({
  children,
  gap,
  className,
  ...rest
}: PanelBodyProps) {
  return (
    <div
      className={surfaceBody({ gap, className: [styles['body'], className] })}
      {...rest}
    >
      {children}
    </div>
  )
}

export function Body(props: PanelBodyProps) {
  const { collapsible } = usePanelContext()

  if (collapsible) {
    return <PanelBodyCollapsible data-panel="" {...props} />
  }
  return <PanelBodyStatic data-panel="" {...props} />
}

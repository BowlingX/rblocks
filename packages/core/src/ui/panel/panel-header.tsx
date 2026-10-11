'use client'

import type { ComponentProps, ReactNode } from 'react'

import { Collapsible } from '@base-ui/react/collapsible'
import { cx } from 'cva'
import { ChevronRight } from 'lucide-react'

import { surfaceHeader, surfaceTitle } from '#ui/surface'

import baseStyles from '../shared/collapsible-base.module.css'
import { usePanelContext } from './panel-context.js'
import styles from './styles.module.css'

export interface PanelHeaderProps extends Omit<
  ComponentProps<'div'>,
  'title' | 'prefix'
> {
  /** The title displayed in the header */
  title: ReactNode
  /** Optional content to display before the title (e.g., a back button) */
  prefix?: ReactNode
  /** Optional content to display at the end of the header (e.g., actions, badges) */
  suffix?: ReactNode
  /** Props for the collapse trigger of a collapsible panel, e.g. `aria-controls` for content rendered elsewhere */
  triggerProps?: Pick<
    ComponentProps<typeof Collapsible.Trigger>,
    'aria-controls' | 'id'
  >
}

function PanelHeaderCollapsible({
  title,
  prefix,
  suffix,
  triggerProps,
  className,
  ...rest
}: PanelHeaderProps) {
  return (
    <div
      className={cx(
        baseStyles['triggerWrapper'],
        styles['headerWrapper'],
        className,
      )}
      {...rest}
    >
      {prefix}
      <Collapsible.Trigger
        {...triggerProps}
        className={cx(baseStyles['trigger'], styles['header'])}
      >
        <ChevronRight className={baseStyles['triggerIcon']} />
        <span className={surfaceTitle()}>{title}</span>
      </Collapsible.Trigger>
      {suffix && (
        <div className={cx(baseStyles['suffix'], styles['headerSuffix'])}>
          {suffix}
        </div>
      )}
    </div>
  )
}

function PanelHeaderStatic({
  title,
  prefix,
  suffix,
  className,
  ...rest
}: PanelHeaderProps) {
  return (
    <div
      className={cx(
        baseStyles['triggerWrapper'],
        styles['headerWrapper'],
        styles['headerStatic'],
        className,
      )}
      {...rest}
    >
      <div className={surfaceHeader({ class: styles['header'] })}>
        {prefix}
        <span className={surfaceTitle()}>{title}</span>
        {suffix}
      </div>
    </div>
  )
}

export function Header({ triggerProps, ...props }: PanelHeaderProps) {
  const { collapsible } = usePanelContext()

  if (collapsible) {
    return <PanelHeaderCollapsible {...props} triggerProps={triggerProps} />
  }
  return <PanelHeaderStatic {...props} />
}

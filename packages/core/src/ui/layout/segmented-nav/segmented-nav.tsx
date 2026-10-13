'use client'

import {
  type ComponentPropsWithRef,
  type ReactElement,
  type ReactNode,
  useRef,
} from 'react'

import { useRender } from '@base-ui/react/use-render'
import { cx } from 'cva'

import { SegmentIndicator } from '#ui/shared/segment-indicator.jsx'
import { segmentedTrack } from '#ui/shared/segmented-track.js'
import { Text } from '#ui/text'

import styles from './styles.module.css'

export interface RootProps {
  /** Accessible name of the navigation landmark. */
  label: string
  /** Changes with the current section, moving the highlight in the same commit. */
  activeKey?: string
  className?: string
  children: ReactNode
}

/** Links between an app's sections as a segmented control with a sliding highlight. */
export function Root({ label, activeKey, className, children }: RootProps) {
  const navRef = useRef<HTMLElement>(null)
  return (
    <nav
      ref={navRef}
      aria-label={label}
      className={segmentedTrack({ class: cx(styles['root'], className) })}
    >
      <SegmentIndicator
        containerRef={navRef}
        activeSelector="[aria-current]"
        activeKey={activeKey}
      />
      {children}
    </nav>
  )
}

export interface LinkProps {
  /** Marks the current section's link. */
  active?: boolean
  /** The link element, e.g. a router link. */
  render: ReactElement<ComponentPropsWithRef<'a'>>
  children: ReactNode
}

export function Link({ active, render, children }: LinkProps) {
  return useRender({
    render,
    props: {
      className: styles['link'],
      'aria-current': active ? 'page' : undefined,
      children: (
        <Text
          render={<span />}
          variant={active ? 'body' : 'secondary'}
          size="sm"
          bold
        >
          {children}
        </Text>
      ),
    },
  })
}

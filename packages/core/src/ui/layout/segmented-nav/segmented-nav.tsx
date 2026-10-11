'use client'

import type { ComponentPropsWithRef, ReactElement, ReactNode } from 'react'

import { useRender } from '@base-ui/react/use-render'

import { segmentedTrack } from '#ui/shared/segmented-track.js'
import { Text } from '#ui/text'

import styles from './styles.module.css'

export interface RootProps {
  /** Accessible name of the navigation landmark. */
  label: string
  className?: string
  children: ReactNode
}

/** Links between the sections of an app, shown as a segmented control. */
export function Root({ label, className, children }: RootProps) {
  return (
    <nav aria-label={label} className={segmentedTrack({ class: className })}>
      {children}
    </nav>
  )
}

export interface LinkProps {
  /** Marks the link of the section on screen. */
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

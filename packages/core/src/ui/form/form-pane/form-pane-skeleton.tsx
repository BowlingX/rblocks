'use client'

import type { ReactNode } from 'react'

import { useIntl } from 'react-intl'

import { fieldGrid } from '#ui/form/field-layout.js'
import { Panel } from '#ui/panel'
import { skeletonBar } from '#ui/shared/skeleton.js'

import { messages } from './form-pane.lang.js'
import styles from './styles.module.css'

const LABEL_STYLES = ['45%', '70%', '55%', '60%'].map((width) => ({ width }))

export interface SkeletonProps {
  /** Number of label and control rows to render. */
  rows?: number
  /** Number of button placeholders in a footer below the rows. */
  actions?: number
  /** Matches the label position of the fields the skeleton stands in for. */
  labelPosition?: 'side' | 'top'
  /** Rendered at the end of the header, e.g. a close button. */
  suffix?: ReactNode
  className?: string
}

/** Placeholder for a titled form panel while the data its fields depend on loads. */
export function Skeleton({
  rows = 4,
  actions = 0,
  labelPosition = 'side',
  suffix,
  className,
}: SkeletonProps) {
  const intl = useIntl()
  return (
    <output
      aria-busy="true"
      aria-label={intl.formatMessage(messages.loading)}
      className={styles['skeleton']}
    >
      <Panel.Root className={className}>
        <Panel.Header
          title={
            <span className={skeletonBar({ className: styles['title'] })} />
          }
          suffix={suffix}
        />
        <Panel.Body gap="sm">
          {Array.from({ length: rows }, (_, index) => (
            <div
              key={index}
              className={fieldGrid({
                labelPosition,
                className: styles['skeletonRow'],
              })}
            >
              <span
                className={skeletonBar()}
                style={LABEL_STYLES[index % LABEL_STYLES.length]}
              />
              <span className={skeletonBar({ shape: 'control' })} />
            </div>
          ))}
        </Panel.Body>
        {actions > 0 ? (
          <Panel.Footer>
            {Array.from({ length: actions }, (_, index) => (
              <span
                key={index}
                className={skeletonBar({
                  shape: 'control',
                  className: styles['action'],
                })}
              />
            ))}
          </Panel.Footer>
        ) : null}
      </Panel.Root>
    </output>
  )
}

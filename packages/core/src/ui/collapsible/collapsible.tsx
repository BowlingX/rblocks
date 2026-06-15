'use client'

import type { ReactNode } from 'react'

import { Panel, type PanelProps } from '#ui/panel'

interface CollapsibleProps extends Omit<
  PanelProps,
  'children' | 'collapsible'
> {
  /** The title displayed in the trigger */
  title: ReactNode
  /** Optional content to display at the end of the trigger (e.g., error icon) */
  suffix?: ReactNode
  /** The collapsible content */
  children: ReactNode
  /** Optional class name to apply to the content container */
  contentClassName?: string
}

/**
 * Collapsible panel component - a convenience wrapper around Panel with collapsible=true.
 *
 * @example
 * ```tsx
 * <Collapsible title="Settings" defaultOpen>
 *   <p>Content here</p>
 * </Collapsible>
 * ```
 */
export function Collapsible({
  title,
  suffix,
  children,
  contentClassName,
  ...rest
}: CollapsibleProps) {
  return (
    <Panel.Root collapsible {...rest}>
      <Panel.Header title={title} suffix={suffix} />
      <Panel.Body className={contentClassName}>{children}</Panel.Body>
    </Panel.Root>
  )
}

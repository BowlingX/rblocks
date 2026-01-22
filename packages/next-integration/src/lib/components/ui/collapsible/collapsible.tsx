'use client';

import type { ComponentProps, ReactNode } from 'react';
import Panel, { type PanelProps } from '../panel';

interface CollapsibleProps
  extends Omit<PanelProps, 'children' | 'collapsible'> {
  /** The title displayed in the trigger */
  title: ReactNode;
  /** Optional content to display at the end of the trigger (e.g., error icon) */
  suffix?: ReactNode;
  /** The collapsible content */
  children: ReactNode;
  /** Optional class name to apply to the content container */
  contentClassName?: string;
  /** Props passed to the trigger element (deprecated, no longer used) */
  triggerProps?: ComponentProps<'button'>;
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
export default function Collapsible({
  title,
  suffix,
  children,
  contentClassName,
  triggerProps: _triggerProps,
  ...rest
}: CollapsibleProps) {
  return (
    <Panel collapsible {...rest}>
      <Panel.Header title={title} suffix={suffix} />
      <Panel.Body className={contentClassName}>{children}</Panel.Body>
    </Panel>
  );
}

export { Collapsible };

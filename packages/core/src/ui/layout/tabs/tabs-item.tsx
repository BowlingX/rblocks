import type { ReactNode } from 'react'

export interface TabsItemProps {
  /** Unique identifier for the tab */
  value: string
  /** Label displayed in the tab trigger */
  label: ReactNode
  /** Whether the tab is disabled */
  disabled?: boolean
  /** Optional icon before the label */
  icon?: ReactNode
  /** Pads the panel, for content without a surface of its own. */
  padded?: boolean
  /** Lays the panel out as a column its content fills instead of scrolling it, e.g. for a data grid that scrolls its own rows. */
  fill?: boolean
  /** Content rendered when tab is active */
  children: ReactNode
}

/**
 * Tabs.Item defines a single tab with its trigger label and panel content.
 * Must be a direct child of Tabs.Root.
 */
export function Item(_props: TabsItemProps) {
  return null
}

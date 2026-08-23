'use client'

import { ChevronDown } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Badge } from '#ui/badge'
import { Menu } from '#ui/menu'
import { VisuallyHidden } from '#ui/visually-hidden'

import {
  CheckableMenuItem,
  menuTriggerClassName,
} from './preview-checkable-menu-item.js'
import { messages } from './preview.lang.js'
import styles from './styles.module.css'

export interface PreviewVariantItem {
  id: string
  label: string
  /** Formatted schedule range rendered under the name. */
  schedule?: string
  /** Marks the variant that serves at the simulated date. */
  activeAtDate?: boolean
}

function VariantItemText({ item }: { item: PreviewVariantItem }) {
  const intl = useIntl()
  return (
    <span className={styles['variantText']}>
      <span className={styles['variantLabel']}>
        {item.label}
        {item.activeAtDate && (
          <Badge variant="success">
            {intl.formatMessage(messages.variantActive)}
          </Badge>
        )}
      </span>
      {item.schedule && (
        <span className={styles['variantSchedule']}>{item.schedule}</span>
      )}
    </span>
  )
}

export interface PreviewMenuVariantSelectionProps {
  items: PreviewVariantItem[]
  value: string | null
  onSelect: (id: string) => void
  className?: string
}

/** Variant menu with schedule ranges; hidden while only one variant exists. */
export function MenuVariantSelection({
  items,
  value,
  onSelect,
  className,
}: PreviewMenuVariantSelectionProps) {
  const intl = useIntl()
  if (items.length < 2) return null

  const current = items.find((item) => item.id === value)

  return (
    <Menu.Root>
      <Menu.Trigger className={menuTriggerClassName(className)}>
        <VisuallyHidden>
          {intl.formatMessage(messages.variantMenu)}:
        </VisuallyHidden>
        {current?.label ?? intl.formatMessage(messages.variantMenu)}
        <ChevronDown aria-hidden className={styles['deviceIcon']} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            {items.map((item) => (
              <CheckableMenuItem
                key={item.id}
                value={item.id}
                active={item.id === value}
                onSelect={onSelect}
              >
                <VariantItemText item={item} />
              </CheckableMenuItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

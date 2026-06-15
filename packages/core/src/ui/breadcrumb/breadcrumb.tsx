'use client'

import { type ReactNode, useMemo } from 'react'

import { cx } from 'cva'

import styles from './styles.module.css'

export interface BreadcrumbItem {
  key: string
  label: ReactNode
  current?: boolean
  onClick?: () => void
  variant?: 'default' | 'branch'
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[]
  separator?: ReactNode
  maxItems?: number
  className?: string
  'aria-label'?: string
}

interface RenderItem extends BreadcrumbItem {
  isEllipsis?: boolean
}

const ELLIPSIS_KEY = '__ellipsis__'

function collapseWithEllipsis(
  items: BreadcrumbItem[],
  maxItems: number,
): RenderItem[] {
  if (items.length <= maxItems || maxItems < 3) return items
  const tailCount = maxItems - 2
  return [
    items[0]!,
    { key: ELLIPSIS_KEY, label: '…', isEllipsis: true },
    ...items.slice(items.length - tailCount),
  ]
}

interface ItemContentProps {
  item: RenderItem
  isCurrent: boolean
}

function ItemContent({ item, isCurrent }: ItemContentProps) {
  const branchClass = item.variant === 'branch' ? styles['branch'] : undefined

  if (item.isEllipsis) {
    return (
      <span
        aria-hidden="true"
        className={cx(styles['label'], styles['ellipsis'])}
      >
        {item.label}
      </span>
    )
  }

  if (isCurrent) {
    return (
      <span
        aria-current="page"
        className={cx(styles['label'], styles['current'], branchClass)}
      >
        {item.label}
      </span>
    )
  }

  if (item.onClick) {
    return (
      <button
        type="button"
        onClick={item.onClick}
        className={cx(styles['label'], styles['link'], branchClass)}
      >
        {item.label}
      </button>
    )
  }

  return <span className={cx(styles['label'], branchClass)}>{item.label}</span>
}

/**
 * Accessible breadcrumb trail. Pass an array of items; the last one is rendered
 * as the current page (with `aria-current="page"`); preceding items with an
 * `onClick` render as buttons, otherwise as plain text.
 *
 * Provide `maxItems` to auto-collapse long trails with a non-interactive
 * ellipsis between the first and last few items.
 */
export function Breadcrumb({
  items,
  separator = '/',
  maxItems,
  className,
  'aria-label': ariaLabel = 'Breadcrumb',
}: BreadcrumbProps) {
  const renderItems = useMemo<RenderItem[]>(
    () => (maxItems ? collapseWithEllipsis(items, maxItems) : items),
    [items, maxItems],
  )

  return (
    <nav aria-label={ariaLabel} className={cx(styles['root'], className)}>
      <ol className={styles['list']}>
        {renderItems.map((item, index) => {
          const isFirst = index === 0
          const isLast = index === renderItems.length - 1
          const isCurrent = item.current ?? isLast

          return (
            <li key={item.key} className={styles['item']}>
              {!isFirst && (
                <span aria-hidden="true" className={styles['separator']}>
                  {separator}
                </span>
              )}
              <ItemContent item={item} isCurrent={isCurrent} />
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export function BreadcrumbSkeleton({
  className,
  'aria-label': ariaLabel = 'Breadcrumb loading',
}: Pick<BreadcrumbProps, 'className' | 'aria-label'>) {
  return (
    <nav
      aria-label={ariaLabel}
      aria-busy="true"
      className={cx(styles['root'], className)}
    >
      <span className={styles['skeleton']} />
    </nav>
  )
}

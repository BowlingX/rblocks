'use client'

import { memo, useCallback } from 'react'

import styles from './document-breadcrumb.module.css'
import { useDocumentNavigation } from './document-navigation.js'

interface BreadcrumbItemProps {
  index: number
  label: string
  isFirst: boolean
  isLast: boolean
  popTo: (index: number) => void
}

const BreadcrumbItem = memo(function BreadcrumbItem({
  index,
  label,
  isFirst,
  isLast,
  popTo,
}: BreadcrumbItemProps) {
  const handleClick = useCallback(() => popTo(index), [popTo, index])

  return (
    <span className={styles['item']}>
      {!isFirst && <span className={styles['separator']}>/</span>}
      {isLast ? (
        <span className={styles['current']}>{label}</span>
      ) : (
        <button type="button" className={styles['link']} onClick={handleClick}>
          {label}
        </button>
      )}
    </span>
  )
})

export const DocumentBreadcrumb = memo(function DocumentBreadcrumb() {
  const navigation = useDocumentNavigation()

  if (!navigation || navigation.stack.length <= 1) return null

  const { stack, popTo } = navigation

  return (
    <nav className={styles['root']}>
      {stack.map((entry, index) => {
        const isLast = index === stack.length - 1
        const label = entry.doc.getName() ?? (index === 0 ? 'Page' : 'Symbol')
        const key = `${entry.doc.ydoc.guid}:${entry.symbolId ?? 'root'}`

        return (
          <BreadcrumbItem
            key={key}
            index={index}
            label={label}
            isFirst={index === 0}
            isLast={isLast}
            popTo={popTo}
          />
        )
      })}
    </nav>
  )
})

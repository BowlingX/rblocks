'use client'

import { memo } from 'react'
import { useDocumentNavigation } from './document-navigation'
import styles from './document-breadcrumb.module.css'

export const DocumentBreadcrumb = memo(function DocumentBreadcrumb() {
  const navigation = useDocumentNavigation()

  if (!navigation || navigation.stack.length <= 1) return null

  const { stack, popTo } = navigation

  return (
    <nav className={styles['root']}>
      {stack.map((entry, index) => {
        const isLast = index === stack.length - 1
        const label = entry.doc.getName() ?? (index === 0 ? 'Page' : 'Symbol')

        return (
          <span key={index} className={styles['item']}>
            {index > 0 && <span className={styles['separator']}>/</span>}
            {isLast ? (
              <span className={styles['current']}>{label}</span>
            ) : (
              <button
                type="button"
                className={styles['link']}
                onClick={() => popTo(index)}
              >
                {label}
              </button>
            )}
          </span>
        )
      })}
    </nav>
  )
})

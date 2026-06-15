'use client'

import { memo, useMemo } from 'react'

import { type IntlShape, useIntl } from 'react-intl'

import { Breadcrumb, type BreadcrumbItem } from '#ui/breadcrumb'

import { messages } from './document-breadcrumb.lang.js'
import {
  useDocumentNavigation,
  type DocumentNavigationContextValue,
} from './document-navigation.js'

type StackEntry = DocumentNavigationContextValue['stack'][number]

function entryLabel(entry: StackEntry, index: number, intl: IntlShape) {
  return (
    entry.doc.getName() ??
    intl.formatMessage(index === 0 ? messages.page : messages.symbol)
  )
}

function entryKey(entry: StackEntry) {
  return `${entry.doc.ydoc.guid}:${entry.symbolId ?? 'root'}`
}

export const DocumentBreadcrumb = memo(function DocumentBreadcrumb() {
  const intl = useIntl()
  const navigation = useDocumentNavigation()

  const items = useMemo<BreadcrumbItem[]>(() => {
    if (!navigation) return []
    const { stack, popTo } = navigation
    const lastIndex = stack.length - 1
    return stack.map((entry, index) => ({
      key: entryKey(entry),
      label: entryLabel(entry, index, intl),
      current: index === lastIndex,
      onClick: index === lastIndex ? undefined : () => popTo(index),
    }))
  }, [navigation, intl])

  if (!navigation || navigation.stack.length <= 1) return null

  return (
    <Breadcrumb
      items={items}
      aria-label={intl.formatMessage(messages.documentNavigation)}
    />
  )
})

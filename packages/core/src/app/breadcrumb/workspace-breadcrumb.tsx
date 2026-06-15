'use client'

import { useCallback, useMemo } from 'react'

import { useFragment } from '@apollo/client/react'
import { type IntlShape, useIntl } from 'react-intl'
import { useMatch, useNavigate, NavigateFunction } from 'react-router'

import { WorkspaceBreadcrumbDocumentFragment } from '#cms/document-tree'
import {
  type DocumentNavigationContextValue,
  useDocumentNavigation,
} from '#editor/document-navigation.jsx'
import {
  Breadcrumb,
  BreadcrumbSkeleton,
  type BreadcrumbItem,
} from '#ui/breadcrumb'

import styles from './styles.module.css'
import { messages } from './workspace-breadcrumb.lang.js'

function documentLabel(
  intl: IntlShape,
  slug: string | null | undefined,
  name: string,
) {
  return name.trim() || slug || intl.formatMessage(messages.untitled)
}

function buildSymbolItems(
  intl: IntlShape,
  stack: DocumentNavigationContextValue['stack'],
  documentTreeId: string,
  navigate: NavigateFunction,
): BreadcrumbItem[] {
  const symbolEntries = stack.slice(1)
  const lastIndex = symbolEntries.length - 1
  return symbolEntries.map((entry, index) => {
    const isLast = index === lastIndex
    const stackToHere = symbolEntries
      .slice(0, index + 1)
      .map((e) => e.symbolId)
      .filter(Boolean) as string[]
    return {
      key: `symbol:${entry.symbolId ?? index}`,
      label: entry.doc.getName() ?? intl.formatMessage(messages.symbol),
      current: isLast,
      onClick: isLast
        ? undefined
        : () =>
            navigate(`/documents/${documentTreeId}/${stackToHere.join('/')}`),
    }
  })
}

interface ItemsArgs {
  intl: IntlShape
  documentTreeId: string
  documentLabelText: string
  navigation: DocumentNavigationContextValue | null
  navigate: NavigateFunction
  navigateToDocument: () => void
}

function buildBreadcrumbItems({
  intl,
  documentTreeId,
  documentLabelText,
  navigation,
  navigate,
  navigateToDocument,
}: ItemsArgs): BreadcrumbItem[] {
  const stack = navigation?.stack ?? []
  const symbolItems = buildSymbolItems(intl, stack, documentTreeId, navigate)
  const isCurrent = symbolItems.length === 0
  return [
    {
      key: 'document',
      label: documentLabelText,
      current: isCurrent,
      onClick: isCurrent ? undefined : navigateToDocument,
    },
    ...symbolItems,
  ]
}

function useDocumentLabel(documentTreeId: string | null) {
  const intl = useIntl()
  const fragment = useFragment({
    fragment: WorkspaceBreadcrumbDocumentFragment,
    from: documentTreeId
      ? { __typename: 'PageNode', rowId: documentTreeId }
      : null,
  })
  if (!documentTreeId || !fragment.complete) return null
  return documentLabel(intl, fragment.data.slug, fragment.data.name)
}

function useBreadcrumbItems(documentTreeId: string | null) {
  const intl = useIntl()
  const documentLabelText = useDocumentLabel(documentTreeId)
  const navigation = useDocumentNavigation()
  const navigate = useNavigate()

  const navigateToDocument = useCallback(() => {
    if (documentTreeId) navigate(`/documents/${documentTreeId}`)
  }, [documentTreeId, navigate])

  return useMemo<BreadcrumbItem[] | null>(() => {
    if (!documentTreeId || documentLabelText === null) return null
    return buildBreadcrumbItems({
      intl,
      documentTreeId,
      documentLabelText,
      navigation,
      navigate,
      navigateToDocument,
    })
  }, [
    intl,
    documentTreeId,
    documentLabelText,
    navigation,
    navigate,
    navigateToDocument,
  ])
}

function useDocumentTreeIdFromUrl() {
  const match = useMatch('/documents/:documentTreeId/*')
  return match?.params['documentTreeId'] ?? null
}

export function WorkspaceBreadcrumb() {
  const intl = useIntl()
  const documentTreeId = useDocumentTreeIdFromUrl()
  const items = useBreadcrumbItems(documentTreeId)
  const isLoading = documentTreeId !== null && items === null

  const emptyItems = useMemo<BreadcrumbItem[]>(
    () => [
      { key: 'empty', label: intl.formatMessage(messages.emptyWorkspace) },
    ],
    [intl],
  )

  if (isLoading) {
    return (
      <BreadcrumbSkeleton
        className={styles['root']}
        aria-label={intl.formatMessage(messages.workspaceLoading)}
      />
    )
  }

  return (
    <Breadcrumb
      items={items ?? emptyItems}
      maxItems={5}
      className={styles['root']}
      aria-label={intl.formatMessage(messages.workspace)}
    />
  )
}

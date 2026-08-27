'use client'

import { type ReactNode, useCallback, useMemo } from 'react'

import { useFragment } from '@apollo/client/react'
import { type IntlShape, useIntl } from 'react-intl'
import { type NavigateFunction, useNavigate } from 'react-router'

import { useWorkspaceTarget } from '#app/routes/editor/use-workspace-kind.js'
import {
  type WorkspaceKind,
  type WorkspaceTarget,
  workspaceBasePath,
} from '#app/routes/editor/workspace-path.js'
import { WorkspaceBreadcrumbDocumentFragment } from '#cms/document-tree'
import { useDocumentVariants } from '#cms/document-variants'
import { SymbolTreeRowFragment, useSymbolNameMap } from '#cms/symbol-tree'
import { TemplateTreeRowFragment } from '#cms/template-tree'
import {
  type DocumentNavigationContextValue,
  useDocumentNavigation,
} from '#editor/document-navigation.jsx'
import { useDocumentSyncStore } from '#editor/document-sync-store.js'
import {
  Breadcrumb,
  BreadcrumbSkeleton,
  type BreadcrumbItem,
} from '#ui/breadcrumb'
import { Tooltip } from '#ui/tooltip'

import styles from './styles.module.css'
import { messages } from './workspace-breadcrumb.lang.js'

const variantTriggerProps = { render: <span /> }

function withVariantTooltip(
  intl: IntlShape,
  label: ReactNode,
  variantName: string,
): ReactNode {
  return (
    <Tooltip triggerProps={variantTriggerProps} trigger={label}>
      {intl.formatMessage(messages.variantTooltip, { variant: variantName })}
    </Tooltip>
  )
}

function useActiveVariantName() {
  const activeDocumentId = useDocumentSyncStore((s) => s.activeDocumentId)
  const activeVariantId = useDocumentSyncStore((s) => s.activeVariantId)
  const { activeVariant } = useDocumentVariants(
    activeDocumentId,
    activeVariantId,
  )
  return activeVariant?.displayName ?? null
}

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
  basePath: string,
  navigate: NavigateFunction,
  nameMap: Map<string, string>,
): BreadcrumbItem[] {
  const symbolEntries = stack.slice(1)
  const lastIndex = symbolEntries.length - 1
  return symbolEntries.map((entry, index) => {
    const isLast = index === lastIndex
    const stackToHere = symbolEntries
      .slice(0, index + 1)
      .map((e) => e.symbolId)
      .filter(Boolean) as string[]
    const name = entry.symbolId ? nameMap.get(entry.symbolId)?.trim() : null
    return {
      key: `symbol:${entry.symbolId ?? 'unknown'}:${index}`,
      label: name || intl.formatMessage(messages.symbol),
      current: isLast,
      onClick: isLast
        ? undefined
        : () => navigate(`${basePath}/${stackToHere.join('/')}`),
    }
  })
}

interface ItemsArgs {
  intl: IntlShape
  basePath: string
  rootLabelText: string
  navigation: DocumentNavigationContextValue | null
  navigate: NavigateFunction
  navigateToRoot: () => void
  variantName: string | null
  symbolNameMap: Map<string, string>
}

function decorateWithVariant(
  items: BreadcrumbItem[],
  intl: IntlShape,
  variantName: string | null,
  isFirstLevel: boolean,
): BreadcrumbItem[] {
  if (!variantName) return items
  if (isFirstLevel) {
    return items.map((item, index) =>
      index === 0
        ? {
            ...item,
            label: (
              <>
                {item.label}{' '}
                <span className={styles['variant']}>({variantName})</span>
              </>
            ),
          }
        : item,
    )
  }
  return items.map((item) => ({
    ...item,
    label: withVariantTooltip(intl, item.label, variantName),
  }))
}

function buildBreadcrumbItems({
  intl,
  basePath,
  rootLabelText,
  navigation,
  navigate,
  navigateToRoot,
  variantName,
  symbolNameMap,
}: ItemsArgs): BreadcrumbItem[] {
  const stack = navigation?.stack ?? []
  const symbolItems = buildSymbolItems(
    intl,
    stack,
    basePath,
    navigate,
    symbolNameMap,
  )
  const isFirstLevel = symbolItems.length === 0
  const rootItem: BreadcrumbItem = {
    key: 'root',
    label: rootLabelText,
    current: isFirstLevel,
    onClick: isFirstLevel ? undefined : navigateToRoot,
  }
  return decorateWithVariant(
    [rootItem, ...symbolItems],
    intl,
    variantName,
    isFirstLevel,
  )
}

function useRootLabel(treeRowId: string | null, kind: WorkspaceKind | null) {
  const intl = useIntl()
  const rowId = treeRowId ?? ''
  const documentFragment = useFragment({
    fragment: WorkspaceBreadcrumbDocumentFragment,
    from: kind === 'document' ? { __typename: 'PageNode', rowId } : null,
  })
  const symbolFragment = useFragment({
    fragment: SymbolTreeRowFragment,
    from: kind === 'symbol' ? { __typename: 'Symbol', rowId } : null,
  })
  const templateFragment = useFragment({
    fragment: TemplateTreeRowFragment,
    from: kind === 'template' ? { __typename: 'Template', rowId } : null,
  })

  const byKind = {
    document: documentFragment,
    symbol: symbolFragment,
    template: templateFragment,
  }
  const fragment = kind ? byKind[kind] : null
  if (!treeRowId || !fragment?.complete) return null
  const data = fragment.data as { slug?: string | null; name: string }
  return documentLabel(intl, data.slug, data.name)
}

function useBreadcrumbItems(target: WorkspaceTarget | null) {
  const intl = useIntl()
  const treeRowId = target?.treeRowId ?? null
  const kind = target?.kind ?? null
  const rootLabelText = useRootLabel(treeRowId, kind)
  const navigation = useDocumentNavigation()
  const navigate = useNavigate()
  const variantName = useActiveVariantName()
  const symbolNameMap = useSymbolNameMap()

  const basePath = treeRowId && kind ? workspaceBasePath(kind, treeRowId) : null

  const navigateToRoot = useCallback(() => {
    if (basePath) navigate(basePath)
  }, [basePath, navigate])

  return useMemo<BreadcrumbItem[] | null>(() => {
    if (!basePath || rootLabelText === null) return null
    return buildBreadcrumbItems({
      intl,
      basePath,
      rootLabelText,
      navigation,
      navigate,
      navigateToRoot,
      variantName,
      symbolNameMap,
    })
  }, [
    intl,
    basePath,
    rootLabelText,
    navigation,
    navigate,
    navigateToRoot,
    variantName,
    symbolNameMap,
  ])
}

export function WorkspaceBreadcrumb() {
  const intl = useIntl()
  const target = useWorkspaceTarget()
  const items = useBreadcrumbItems(target)
  const isLoading = target !== null && items === null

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

'use client'

import { useCallback, useEffect, useMemo } from 'react'

import { Component, FileText, LayoutTemplate, ListTree } from 'lucide-react'
import { type MessageDescriptor, useIntl } from 'react-intl'
import { useNavigate } from 'react-router'

import { useWorkspaceTarget } from '#app/routes/editor/use-workspace-kind.js'
import { workspaceBasePath } from '#app/routes/editor/workspace-path.js'
import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { DocumentTree } from '#editor/sidebar/document-tree'
import { StructureTree } from '#editor/sidebar/structure-tree'
import { SymbolTree } from '#editor/sidebar/symbol-tree'
import { TemplateTree } from '#editor/sidebar/template-tree'
import { useOutlineRequests } from '#editor/use-outline-requests.js'
import { ResizableSidebar } from '#ui/layout/resizable-sidebar'
import { Tabs } from '#ui/layout/tabs'
import { emptyState } from '#ui/shared/empty-state.js'

import { AppShellLeftPanelHeaderSuffix } from './app-shell-left-panel-header-suffix.js'
import { messages } from './app-shell-left-panel.lang.js'
import {
  type LeftPanelTab,
  LeftPanelProvider,
  useLeftPanelTabStore,
} from './left-panel-context.js'

const EmptyTabBody = ({ message }: { message: string }) => (
  <div className={emptyState()}>{message}</div>
)

const TAB_HEADERS: Record<LeftPanelTab, MessageDescriptor> = {
  pages: messages.documentsHeader,
  tree: messages.outlineHeader,
  symbols: messages.symbolsHeader,
  templates: messages.templatesHeader,
}

const TREE_TABS = [
  {
    value: 'pages',
    kind: 'document',
    label: messages.pagesTab,
    Icon: FileText,
    Tree: DocumentTree,
  },
  {
    value: 'symbols',
    kind: 'symbol',
    label: messages.symbolsTab,
    Icon: Component,
    Tree: SymbolTree,
  },
  {
    value: 'templates',
    kind: 'template',
    label: messages.templatesTab,
    Icon: LayoutTemplate,
    Tree: TemplateTree,
  },
] as const

function RoutedTree({
  kind,
  Tree,
  selectedId,
}: Pick<(typeof TREE_TABS)[number], 'kind' | 'Tree'> & {
  selectedId: string | null
}) {
  const navigate = useNavigate()
  const onSelect = useCallback(
    (rowId: string | null) => {
      if (rowId) navigate(workspaceBasePath(kind, rowId))
    },
    [navigate, kind],
  )
  return <Tree selectedId={selectedId} onSelect={onSelect} />
}

function useLeftPanelTabState(
  routeTab: LeftPanelTab | null,
  hasDocument: boolean,
) {
  const activeTab = useLeftPanelTabStore((s) => s.activeTab)
  const setActiveTab = useLeftPanelTabStore((s) => s.setActiveTab)

  // Keyed on the workspace kind (not the row id): follows cross-kind navigation
  // without yanking the user off Outline between two same-kind nodes.
  useEffect(() => {
    if (routeTab) setActiveTab(routeTab)
  }, [routeTab, setActiveTab])

  // Fall back to Pages when no document is open and they're stranded on the
  // (now disabled) Outline tab.
  useEffect(() => {
    if (!hasDocument && activeTab === 'tree') {
      setActiveTab('pages')
    }
  }, [hasDocument, activeTab, setActiveTab])

  const showOutline = useCallback(() => setActiveTab('tree'), [setActiveTab])
  useOutlineRequests(showOutline)

  const handleTabChange = useCallback(
    (next: string) => {
      setActiveTab(next as LeftPanelTab)
    },
    [setActiveTab],
  )

  const leftPanelContext = useMemo(
    () => ({ activeTab, setActiveTab }),
    [activeTab, setActiveTab],
  )

  return { activeTab, handleTabChange, leftPanelContext }
}

export const AppShellLeftPanel = () => {
  const intl = useIntl()
  const navigation = useDocumentNavigation()
  const target = useWorkspaceTarget()
  const routeTab =
    TREE_TABS.find((tab) => tab.kind === target?.kind)?.value ?? null
  const { activeTab, handleTabChange, leftPanelContext } = useLeftPanelTabState(
    routeTab,
    Boolean(navigation),
  )

  return (
    <LeftPanelProvider value={leftPanelContext}>
      <ResizableSidebar
        title={intl.formatMessage(messages.documentsPanelTitle)}
        position="left"
        header={intl.formatMessage(TAB_HEADERS[activeTab])}
        headerSuffix={<AppShellLeftPanelHeaderSuffix />}
      >
        <Tabs.Root
          orientation="vertical"
          iconOnly
          value={activeTab}
          onValueChange={handleTabChange}
        >
          <Tabs.Item
            value="tree"
            label={intl.formatMessage(messages.treeTab)}
            icon={<ListTree />}
            disabled={!navigation}
          >
            {navigation ? (
              <StructureTree doc={navigation.currentDoc} />
            ) : (
              <EmptyTabBody
                message={intl.formatMessage(messages.noDocumentOpen)}
              />
            )}
          </Tabs.Item>
          {TREE_TABS.map(({ value, kind, label, Icon, Tree }) => (
            <Tabs.Item
              key={value}
              value={value}
              label={intl.formatMessage(label)}
              icon={<Icon />}
            >
              <RoutedTree
                kind={kind}
                Tree={Tree}
                selectedId={target?.kind === kind ? target.treeRowId : null}
              />
            </Tabs.Item>
          ))}
        </Tabs.Root>
      </ResizableSidebar>
    </LeftPanelProvider>
  )
}

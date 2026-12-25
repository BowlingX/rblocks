'use client'

import { useCallback, useEffect } from 'react'

import { Component, FileText, LayoutTemplate } from 'lucide-react'
import { useIntl } from 'react-intl'
import { useNavigate } from 'react-router'

import { useWorkspaceTarget } from '#app/routes/editor/use-workspace-kind.js'
import {
  workspaceBasePath,
  type WorkspaceKind,
} from '#app/routes/editor/workspace-path.js'
import { DocumentTree } from '#editor/sidebar/document-tree'
import { SymbolTree } from '#editor/sidebar/symbol-tree'
import { TemplateTree } from '#editor/sidebar/template-tree'
import { ResizableSidebar } from '#ui/layout/resizable-sidebar'
import { Tabs } from '#ui/layout/tabs'

import { AppShellLeftPanelHeaderSuffix } from './app-shell-left-panel-header-suffix.js'
import { messages } from './app-shell-left-panel.lang.js'
import { useLeftPanelTabStore } from './left-panel-tab-store.js'
import { OutlinePane } from './outline-pane.js'
import styles from './styles.module.css'

const TREES = [
  {
    kind: 'document',
    header: messages.documentsHeader,
    label: messages.pagesTab,
    Icon: FileText,
    Tree: DocumentTree,
  },
  {
    kind: 'symbol',
    header: messages.symbolsHeader,
    label: messages.symbolsTab,
    Icon: Component,
    Tree: SymbolTree,
  },
  {
    kind: 'template',
    header: messages.templatesHeader,
    label: messages.templatesTab,
    Icon: LayoutTemplate,
    Tree: TemplateTree,
  },
] as const

function RoutedTree({
  kind,
  Tree,
  selectedId,
}: Pick<(typeof TREES)[number], 'kind' | 'Tree'> & {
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

/** The tab of the documents listed; it follows the open document's kind. */
function useActiveKind(routeKind: WorkspaceKind | null) {
  const activeTab = useLeftPanelTabStore((s) => s.activeTab)
  const setActiveTab = useLeftPanelTabStore((s) => s.setActiveTab)
  const followRoute = useLeftPanelTabStore((s) => s.followRoute)

  useEffect(() => {
    if (routeKind) followRoute(routeKind)
  }, [routeKind, followRoute])

  const handleTabChange = useCallback(
    (next: string) => setActiveTab(next as WorkspaceKind),
    [setActiveTab],
  )
  return [activeTab, handleTabChange] as const
}

export const AppShellLeftPanel = () => {
  const intl = useIntl()
  const target = useWorkspaceTarget()
  const [activeKind, handleTabChange] = useActiveKind(target?.kind ?? null)
  const { header } = TREES.find(({ kind }) => kind === activeKind)!

  return (
    <ResizableSidebar
      title={intl.formatMessage(messages.documentsPanelTitle)}
      position="left"
      header={intl.formatMessage(header)}
      headerSuffix={<AppShellLeftPanelHeaderSuffix kind={activeKind} />}
    >
      <Tabs.Root
        orientation="vertical"
        iconOnly
        value={activeKind}
        onValueChange={handleTabChange}
        className={styles['leftPanelLists']}
      >
        {TREES.map(({ kind, label, Icon, Tree }) => (
          <Tabs.Item
            key={kind}
            value={kind}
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
      <OutlinePane />
    </ResizableSidebar>
  )
}

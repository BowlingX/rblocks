'use client'

import { useCallback, useEffect, useMemo } from 'react'

import { Component, FileText, LayoutTemplate, ListTree } from 'lucide-react'
import { type MessageDescriptor, useIntl } from 'react-intl'
import { useMatch, useNavigate } from 'react-router'

import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { DocumentTree } from '#editor/sidebar/document-tree'
import { StructureTree } from '#editor/sidebar/structure-tree'
import { SymbolTree } from '#editor/sidebar/symbol-tree'
import { TemplateTree } from '#editor/sidebar/template-tree'
import { useNodeSelectionStart } from '#editor/use-node-selection-start.js'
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

export const AppShellLeftPanel = () => {
  const intl = useIntl()
  const navigate = useNavigate()
  const navigation = useDocumentNavigation()
  const match = useMatch('/documents/:documentTreeId/*')
  const symbolMatch = useMatch('/symbols/:symbolTreeId/*')
  const templateMatch = useMatch('/templates/:templateTreeId/*')
  const activeDocumentTreeId = match?.params['documentTreeId'] ?? null
  const activeSymbolTreeId = symbolMatch?.params['symbolTreeId'] ?? null
  const activeTemplateTreeId = templateMatch?.params['templateTreeId'] ?? null
  const hasDocument = Boolean(navigation)

  const activeTab = useLeftPanelTabStore((s) => s.activeTab)
  const setActiveTab = useLeftPanelTabStore((s) => s.setActiveTab)

  // Keyed on the workspace kind (not the row id): follows cross-kind navigation
  // without yanking the user off Outline between two same-kind nodes.
  const routeTab: LeftPanelTab | null = activeSymbolTreeId
    ? 'symbols'
    : activeTemplateTreeId
      ? 'templates'
      : activeDocumentTreeId
        ? 'pages'
        : null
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
  useNodeSelectionStart(showOutline)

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

  const handleSelectDocument = useCallback(
    (rowId: string | null) => {
      if (!rowId) return
      navigate(`/documents/${rowId}`)
    },
    [navigate],
  )

  const handleSelectSymbol = useCallback(
    (rowId: string | null) => {
      if (!rowId) return
      navigate(`/symbols/${rowId}`)
    },
    [navigate],
  )

  const handleSelectTemplate = useCallback(
    (rowId: string | null) => {
      if (!rowId) return
      navigate(`/templates/${rowId}`)
    },
    [navigate],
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
            disabled={!hasDocument}
          >
            {navigation ? (
              <StructureTree doc={navigation.currentDoc} />
            ) : (
              <EmptyTabBody
                message={intl.formatMessage(messages.noDocumentOpen)}
              />
            )}
          </Tabs.Item>
          <Tabs.Item
            value="pages"
            label={intl.formatMessage(messages.pagesTab)}
            icon={<FileText />}
          >
            <DocumentTree
              selectedId={activeDocumentTreeId}
              onSelect={handleSelectDocument}
            />
          </Tabs.Item>
          <Tabs.Item
            value="symbols"
            label={intl.formatMessage(messages.symbolsTab)}
            icon={<Component />}
          >
            <SymbolTree
              selectedId={activeSymbolTreeId}
              onSelect={handleSelectSymbol}
            />
          </Tabs.Item>
          <Tabs.Item
            value="templates"
            label={intl.formatMessage(messages.templatesTab)}
            icon={<LayoutTemplate />}
          >
            <TemplateTree
              selectedId={activeTemplateTreeId}
              onSelect={handleSelectTemplate}
            />
          </Tabs.Item>
        </Tabs.Root>
      </ResizableSidebar>
    </LeftPanelProvider>
  )
}

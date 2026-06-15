'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { FileText, ListTree } from 'lucide-react'
import { type MessageDescriptor, useIntl } from 'react-intl'
import { useMatch, useNavigate } from 'react-router'

import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { DocumentTree } from '#editor/sidebar/document-tree'
import { StructureTree } from '#editor/sidebar/structure-tree'
import { ResizableSidebar } from '#ui/layout/resizable-sidebar'
import { Tabs } from '#ui/layout/tabs'

import { AppShellLeftPanelHeaderSuffix } from './app-shell-left-panel-header-suffix.js'
import { messages } from './app-shell-left-panel.lang.js'
import { type LeftPanelTab, LeftPanelProvider } from './left-panel-context.js'
import styles from './styles.module.css'

const EmptyTabBody = ({ message }: { message: string }) => (
  <div className={styles['emptyTab']}>{message}</div>
)

const TAB_HEADERS: Record<LeftPanelTab, MessageDescriptor> = {
  pages: messages.documentsHeader,
  tree: messages.outlineHeader,
}

export const AppShellLeftPanel = () => {
  const intl = useIntl()
  const navigate = useNavigate()
  const navigation = useDocumentNavigation()
  const match = useMatch('/documents/:documentTreeId/*')
  const activeDocumentTreeId = match?.params['documentTreeId'] ?? null
  const hasDocument = Boolean(navigation)

  const [activeTab, setActiveTab] = useState<LeftPanelTab>('pages')

  // If the document closes while the user is on the (now disabled) Tree tab,
  // fall back to Pages so they aren't stranded on a disabled tab.
  useEffect(() => {
    if (!hasDocument) {
      setActiveTab((current) => (current === 'tree' ? 'pages' : current))
    }
  }, [hasDocument])

  const handleTabChange = useCallback((next: string) => {
    setActiveTab(next as LeftPanelTab)
  }, [])

  const leftPanelContext = useMemo(
    () => ({ activeTab, setActiveTab }),
    [activeTab],
  )

  const handleSelectDocument = useCallback(
    (rowId: string | null) => {
      if (!rowId) return
      navigate(`/documents/${rowId}`)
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
              <StructureTree doc={navigation.currentDoc} iframeId="page-1" />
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
        </Tabs.Root>
      </ResizableSidebar>
    </LeftPanelProvider>
  )
}

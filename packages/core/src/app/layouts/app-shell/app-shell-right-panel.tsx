'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import { useWorkspaceKind } from '#app/routes/editor/use-workspace-kind.js'
import { VariantsSettingsSection } from '#cms/document-variants'
import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { useDocumentSyncStore } from '#editor/document-sync-store.js'
import { useEditorStore } from '#editor/editor-store-context.jsx'
import { ComponentPropsForm } from '#editor/sidebar/component-props-form'
import { DocumentMetaForm } from '#editor/sidebar/document-meta-form'
import { ResizableSidebar } from '#ui/layout/resizable-sidebar'
import { Tabs } from '#ui/layout/tabs'
import { emptyState } from '#ui/shared/empty-state.js'

import { messages } from './app-shell-right-panel.lang.js'

type InspectorTab = 'selection' | 'document' | 'settings'

export const AppShellRightPanel = () => {
  const intl = useIntl()
  const navigation = useDocumentNavigation()
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const documentId = useDocumentSyncStore((s) => s.activeDocumentId)
  const kind = useWorkspaceKind()

  // Symbols carry no metadata schema; templates carry no variants.
  const showMetadata = kind === 'document' || kind === 'template'
  const showVariants = kind === 'document' || kind === 'symbol'

  const [tab, setTab] = useState<InspectorTab>('selection')
  const prevSelectedNodeIdRef = useRef(selectedNodeId)

  useEffect(() => {
    const prev = prevSelectedNodeIdRef.current
    prevSelectedNodeIdRef.current = selectedNodeId
    if (!prev && selectedNodeId) setTab('selection')
  }, [selectedNodeId])

  useEffect(() => {
    setTab((current) => {
      if (current === 'document' && !showMetadata) return 'selection'
      if (current === 'settings' && !showVariants) return 'selection'
      return current
    })
  }, [showMetadata, showVariants])

  const handleTabChange = useCallback(
    (next: string) => setTab(next as InspectorTab),
    [],
  )

  return (
    <ResizableSidebar
      title={intl.formatMessage(messages.inspector)}
      position="right"
      header={intl.formatMessage(messages.inspector)}
    >
      <Tabs.Root value={tab} onValueChange={handleTabChange}>
        <Tabs.Item
          value="selection"
          label={intl.formatMessage(messages.selectionTab)}
        >
          {navigation ? (
            <ComponentPropsForm
              doc={navigation.currentDoc}
              registry={navigation.registry}
              externalDataStore={navigation.externalDataStore}
            />
          ) : (
            <div className={emptyState()}>
              <FormattedMessage defaultMessage="Nothing selected." />
            </div>
          )}
        </Tabs.Item>
        {showMetadata && (
          <Tabs.Item
            value="document"
            label={intl.formatMessage(messages.documentTab)}
          >
            <DocumentMetaForm />
          </Tabs.Item>
        )}
        {showVariants && (
          <Tabs.Item
            value="settings"
            label={intl.formatMessage(messages.settingsTab)}
          >
            {documentId ? (
              <VariantsSettingsSection documentId={documentId} />
            ) : (
              <div className={emptyState()}>
                <FormattedMessage defaultMessage="No document open." />
              </div>
            )}
          </Tabs.Item>
        )}
      </Tabs.Root>
    </ResizableSidebar>
  )
}

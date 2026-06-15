'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import { useActiveDocumentId } from '#cms/document-tree'
import { VariantsSettingsSection } from '#cms/document-variants'
import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { ComponentPropsForm } from '#editor/sidebar/component-props-form'
import { DocumentMetaForm } from '#editor/sidebar/document-meta-form'
import { useEditorStore } from '#editor/store.js'
import { ResizableSidebar } from '#ui/layout/resizable-sidebar'
import { Tabs } from '#ui/layout/tabs'

import { messages } from './app-shell-right-panel.lang.js'
import styles from './styles.module.css'

type InspectorTab = 'selection' | 'document' | 'settings'

export const AppShellRightPanel = () => {
  const intl = useIntl()
  const navigation = useDocumentNavigation()
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const documentId = useActiveDocumentId()

  const [tab, setTab] = useState<InspectorTab>(
    selectedNodeId ? 'selection' : 'document',
  )
  const prevSelectedNodeIdRef = useRef(selectedNodeId)

  useEffect(() => {
    const prev = prevSelectedNodeIdRef.current
    prevSelectedNodeIdRef.current = selectedNodeId
    if (!prev && selectedNodeId) setTab('selection')
  }, [selectedNodeId])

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
            <div className={styles['emptyTab']}>
              <FormattedMessage defaultMessage="Nothing selected." />
            </div>
          )}
        </Tabs.Item>
        <Tabs.Item
          value="document"
          label={intl.formatMessage(messages.documentTab)}
        >
          <DocumentMetaForm />
        </Tabs.Item>
        <Tabs.Item
          value="settings"
          label={intl.formatMessage(messages.settingsTab)}
        >
          {documentId ? (
            <VariantsSettingsSection documentId={documentId} />
          ) : (
            <div className={styles['emptyTab']}>
              <FormattedMessage defaultMessage="No document open." />
            </div>
          )}
        </Tabs.Item>
      </Tabs.Root>
    </ResizableSidebar>
  )
}

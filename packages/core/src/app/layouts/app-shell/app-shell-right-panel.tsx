'use client'

import { useCallback, useEffect, useState } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import type { DocumentTarget } from '#app/routes/editor/workspace-path.js'

import { useOpenTarget } from '#app/routes/editor/open-target.js'
import { VariantsSettingsSection } from '#cms/document-variants'
import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { ComponentPropsForm } from '#editor/sidebar/component-props-form'
import { DocumentMetaForm } from '#editor/sidebar/document-meta-form'
import { DocumentAddressPanel } from '#editor/tree-node-settings'
import { useNodeSelectionStart } from '#editor/use-node-selection-start.js'
import { ResizableSidebar } from '#ui/layout/resizable-sidebar'
import { Tabs } from '#ui/layout/tabs'
import { emptyState } from '#ui/shared/empty-state.js'

import { messages } from './app-shell-right-panel.lang.js'

type InspectorTab = 'selection' | 'document' | 'settings'

function SettingsTabContent({ target }: { target: DocumentTarget | null }) {
  return (
    <>
      {target && target.kind !== 'template' ? (
        <DocumentAddressPanel
          key={target.treeRowId}
          kind={target.kind}
          rowId={target.treeRowId}
        />
      ) : null}
      {target ? (
        <VariantsSettingsSection documentId={target.documentId} />
      ) : (
        <div className={emptyState()}>
          <FormattedMessage defaultMessage="No document open." />
        </div>
      )}
    </>
  )
}

export const AppShellRightPanel = () => {
  const intl = useIntl()
  const navigation = useDocumentNavigation()
  const target = useOpenTarget()
  const kind = target?.kind ?? null

  // Symbols carry no metadata schema; templates carry no variants.
  const showMetadata = kind === 'document' || kind === 'template'
  const showVariants = kind === 'document' || kind === 'symbol'

  const [tab, setTab] = useState<InspectorTab>('selection')
  const showSelection = useCallback(() => setTab('selection'), [])
  useNodeSelectionStart(showSelection)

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
            <SettingsTabContent target={target} />
          </Tabs.Item>
        )}
      </Tabs.Root>
    </ResizableSidebar>
  )
}

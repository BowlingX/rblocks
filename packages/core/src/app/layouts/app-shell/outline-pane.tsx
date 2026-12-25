'use client'

import { useRef } from 'react'

import { useIntl } from 'react-intl'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { AddComponentPopover } from '#editor/sidebar/add-component-popover'
import { StructureTree } from '#editor/sidebar/structure-tree'
import { CollapsiblePane } from '#ui/layout/collapsible-pane'
import { emptyState } from '#ui/shared/empty-state.js'

import { messages } from './app-shell-left-panel.lang.js'
import styles from './styles.module.css'

const STORAGE_KEY = 'rblocks-outline-pane'

function AddComponent() {
  const { componentRegistry } = useWorkspaceConfig()
  const anchorRef = useRef<HTMLDivElement | null>(null)
  return (
    <div ref={anchorRef} className={styles['leftPanelHeaderSuffix']}>
      <AddComponentPopover registry={componentRegistry} anchor={anchorRef} />
    </div>
  )
}

/** The open document's outline below the lists of documents. */
export function OutlinePane() {
  const intl = useIntl()
  const navigation = useDocumentNavigation()
  return (
    <CollapsiblePane
      title={intl.formatMessage(messages.outlineHeader)}
      suffix={navigation && <AddComponent />}
      label={intl.formatMessage(messages.resizeOutline)}
      storageKey={STORAGE_KEY}
    >
      {navigation ? (
        <StructureTree doc={navigation.currentDoc} />
      ) : (
        <div className={emptyState()}>
          {intl.formatMessage(messages.noDocumentOpen)}
        </div>
      )}
    </CollapsiblePane>
  )
}

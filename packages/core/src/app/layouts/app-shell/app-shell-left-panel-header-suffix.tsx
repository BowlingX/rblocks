'use client'

import { useCallback, useRef } from 'react'

import { useNavigate } from 'react-router'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { AddComponentPopover } from '#editor/sidebar/add-component-popover'
import {
  CreateDocumentPopover,
  CreateFolderPopover,
} from '#editor/sidebar/document-tree'

import { useLeftPanel } from './left-panel-context.js'
import styles from './styles.module.css'

export function AppShellLeftPanelHeaderSuffix() {
  const { activeTab } = useLeftPanel()
  const navigation = useDocumentNavigation()
  const { componentRegistry } = useWorkspaceConfig()
  const navigate = useNavigate()
  const anchorRef = useRef<HTMLDivElement | null>(null)

  const handleCreated = useCallback(
    ({ documentTreeRowId }: { documentTreeRowId: string }) => {
      navigate(`/documents/${documentTreeRowId}`)
    },
    [navigate],
  )

  if (activeTab === 'pages') {
    return (
      <div ref={anchorRef} className={styles['leftPanelHeaderSuffix']}>
        <CreateFolderPopover anchor={anchorRef} />
        <CreateDocumentPopover anchor={anchorRef} onCreated={handleCreated} />
      </div>
    )
  }

  if (activeTab === 'tree' && navigation) {
    return (
      <div ref={anchorRef} className={styles['leftPanelHeaderSuffix']}>
        <AddComponentPopover registry={componentRegistry} anchor={anchorRef} />
      </div>
    )
  }

  return null
}

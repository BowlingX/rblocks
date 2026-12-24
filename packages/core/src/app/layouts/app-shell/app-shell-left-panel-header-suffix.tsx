'use client'

import { useCallback, useRef } from 'react'

import { useNavigate } from 'react-router'

import type { CreatedNode } from '#cms/tree-core'

import { useCurrentUserPermissions } from '#app/auth/use-current-user-permissions.js'
import { workspaceBasePath } from '#app/routes/editor/workspace-path.js'
import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { TrashButton } from '#editor/restore'
import { AddComponentPopover } from '#editor/sidebar/add-component-popover'
import {
  CreateDocumentPopover,
  CreateFolderPopover,
} from '#editor/sidebar/document-tree'
import { CreateSymbolPopover } from '#editor/sidebar/symbol-tree'
import { CreateTemplatePopover } from '#editor/sidebar/template-tree'

import { useLeftPanel } from './left-panel-context.js'
import styles from './styles.module.css'

export function AppShellLeftPanelHeaderSuffix() {
  const { activeTab } = useLeftPanel()
  const canPurge = useCurrentUserPermissions().can('content_write')
  const navigation = useDocumentNavigation()
  const { componentRegistry } = useWorkspaceConfig()
  const navigate = useNavigate()
  const anchorRef = useRef<HTMLDivElement | null>(null)

  const handleCreatedDocument = useCallback(
    ({ rowId }: CreatedNode) => {
      navigate(workspaceBasePath('document', rowId))
    },
    [navigate],
  )

  const handleCreatedSymbol = useCallback(
    ({ rowId }: CreatedNode) => {
      navigate(workspaceBasePath('symbol', rowId))
    },
    [navigate],
  )

  const handleCreatedTemplate = useCallback(
    ({ rowId }: CreatedNode) => {
      navigate(workspaceBasePath('template', rowId))
    },
    [navigate],
  )

  if (activeTab === 'pages') {
    return (
      <div ref={anchorRef} className={styles['leftPanelHeaderSuffix']}>
        <TrashButton tree="document" canPurge={canPurge} />
        <CreateFolderPopover tree="document" anchor={anchorRef} />
        <CreateDocumentPopover
          anchor={anchorRef}
          onCreated={handleCreatedDocument}
        />
      </div>
    )
  }

  if (activeTab === 'symbols') {
    return (
      <div ref={anchorRef} className={styles['leftPanelHeaderSuffix']}>
        <TrashButton tree="symbol" canPurge={canPurge} />
        <CreateFolderPopover tree="symbol" anchor={anchorRef} />
        <CreateSymbolPopover
          anchor={anchorRef}
          onCreated={handleCreatedSymbol}
        />
      </div>
    )
  }

  if (activeTab === 'templates') {
    return (
      <div ref={anchorRef} className={styles['leftPanelHeaderSuffix']}>
        <TrashButton tree="template" canPurge={canPurge} />
        <CreateFolderPopover tree="template" anchor={anchorRef} />
        <CreateTemplatePopover
          anchor={anchorRef}
          onCreated={handleCreatedTemplate}
        />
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

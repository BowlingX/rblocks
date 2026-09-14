'use client'

import { useCallback, useRef } from 'react'

import { useNavigate } from 'react-router'

import type { TreeKind } from '#gql/graphql.js'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { TrashButton } from '#editor/restore'
import { AddComponentPopover } from '#editor/sidebar/add-component-popover'
import {
  CreateDocumentPopover,
  CreateFolderPopover,
} from '#editor/sidebar/document-tree'
import {
  CreateSymbolFolderPopover,
  CreateSymbolPopover,
} from '#editor/sidebar/symbol-tree'
import {
  CreateTemplateFolderPopover,
  CreateTemplatePopover,
} from '#editor/sidebar/template-tree'

import { useLeftPanel } from './left-panel-context.js'
import styles from './styles.module.css'

const CONTENT_TREES: TreeKind[] = ['document', 'symbol', 'template']

export function AppShellLeftPanelHeaderSuffix() {
  const { activeTab } = useLeftPanel()
  const navigation = useDocumentNavigation()
  const { componentRegistry } = useWorkspaceConfig()
  const navigate = useNavigate()
  const anchorRef = useRef<HTMLDivElement | null>(null)

  const handleCreatedDocument = useCallback(
    ({ documentTreeRowId }: { documentTreeRowId: string }) => {
      navigate(`/documents/${documentTreeRowId}`)
    },
    [navigate],
  )

  const handleCreatedSymbol = useCallback(
    ({ symbolTreeRowId }: { symbolTreeRowId: string }) => {
      navigate(`/symbols/${symbolTreeRowId}`)
    },
    [navigate],
  )

  const handleCreatedTemplate = useCallback(
    ({ templateTreeRowId }: { templateTreeRowId: string }) => {
      navigate(`/templates/${templateTreeRowId}`)
    },
    [navigate],
  )

  if (activeTab === 'pages') {
    return (
      <div ref={anchorRef} className={styles['leftPanelHeaderSuffix']}>
        <TrashButton trees={CONTENT_TREES} />
        <CreateFolderPopover anchor={anchorRef} />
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
        <TrashButton trees={CONTENT_TREES} />
        <CreateSymbolFolderPopover anchor={anchorRef} />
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
        <TrashButton trees={CONTENT_TREES} />
        <CreateTemplateFolderPopover anchor={anchorRef} />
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

'use client'

import { useCallback, useRef } from 'react'

import { useNavigate } from 'react-router'

import type { CreatedNode } from '#cms/tree-core'

import { useCurrentUserPermissions } from '#app/auth/use-current-user-permissions.js'
import {
  workspaceBasePath,
  type WorkspaceKind,
} from '#app/routes/editor/workspace-path.js'
import { TrashButton } from '#editor/restore'
import {
  CreateDocumentPopover,
  CreateFolderPopover,
} from '#editor/sidebar/document-tree'
import { CreateSymbolPopover } from '#editor/sidebar/symbol-tree'
import { CreateTemplatePopover } from '#editor/sidebar/template-tree'

import styles from './styles.module.css'

const CREATE_POPOVERS = {
  document: CreateDocumentPopover,
  symbol: CreateSymbolPopover,
  template: CreateTemplatePopover,
} as const

/** The trash and the create buttons of the listed kind. */
export function AppShellLeftPanelHeaderSuffix({
  kind,
}: {
  kind: WorkspaceKind
}) {
  const canPurge = useCurrentUserPermissions().can('content_write')
  const navigate = useNavigate()
  const anchorRef = useRef<HTMLDivElement | null>(null)
  const CreatePopover = CREATE_POPOVERS[kind]

  const handleCreated = useCallback(
    ({ rowId }: CreatedNode) => {
      navigate(workspaceBasePath(kind, rowId))
    },
    [navigate, kind],
  )

  return (
    <div key={kind} ref={anchorRef} className={styles['leftPanelHeaderSuffix']}>
      <TrashButton tree={kind} canPurge={canPurge} />
      <CreateFolderPopover tree={kind} anchor={anchorRef} />
      <CreatePopover anchor={anchorRef} onCreated={handleCreated} />
    </div>
  )
}

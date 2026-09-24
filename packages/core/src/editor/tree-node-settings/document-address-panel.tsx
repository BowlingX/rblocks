'use client'

import { useMemo } from 'react'

import { Pencil } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { WorkspaceKind } from '#app/routes/editor/workspace-path.js'
import type {
  CommandTreeDescriptor,
  TreeOperations,
  TreeRowLike,
} from '#cms/tree-core'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { documentTreeDescriptor } from '#cms/document-tree'
import { symbolTreeDescriptor } from '#cms/symbol-tree'
import { useTreeData } from '#cms/tree-core'
import { documentHref, linkMarker } from '#fields/link/helpers.js'
import { CopyField } from '#ui/copy-button'
import { IconButton } from '#ui/icon-button'
import { Panel } from '#ui/panel'

import type { SettingsNode } from './use-tree-node-settings.js'

import { messages } from './tree-node-settings.lang.js'
import { useTreeNodeSettings } from './use-tree-node-settings.js'

interface AddressPanelProps<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends AddressNode,
> {
  descriptor: CommandTreeDescriptor<TOps, TRow, TNode>
  tree: WorkspaceKind
  rowId: string
}

type AddressNode = SettingsNode & { documentId: string | null }

function usePageLink(page: AddressNode | null) {
  const { resolveDocumentHref } = useWorkspaceConfig()
  const documentId = page?.documentId
  const slugPath = page?.slugPath
  return useMemo(() => {
    if (!documentId || slugPath == null) return null
    const href = (resolveDocumentHref ?? documentHref)(
      linkMarker(documentId, slugPath),
    )
    return href ? new URL(href, globalThis.location.origin).href : null
  }, [documentId, slugPath, resolveDocumentHref])
}

const pathOf = (tree: WorkspaceKind, slugPath: string | null) =>
  tree === 'document' ? `/${slugPath ?? ''}` : (slugPath ?? '')

function AddressPanel<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends AddressNode,
>({ descriptor, tree, rowId }: AddressPanelProps<TOps, TRow, TNode>) {
  const intl = useIntl()
  const { dataSource } = useTreeData(descriptor, undefined, 'cache-first')
  const { openSettings, dialog } = useTreeNodeSettings(
    descriptor,
    tree,
    dataSource,
  )
  const node = dataSource?.getNode(rowId) ?? null
  const link = usePageLink(tree === 'document' ? node : null)
  if (!node) return null
  const path = pathOf(tree, node.slugPath)
  return (
    <Panel.Root>
      <Panel.Header
        title={intl.formatMessage(messages.addressTitle)}
        suffix={
          <IconButton
            size="sm"
            aria-label={intl.formatMessage(messages.edit)}
            // oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop
            onClick={() => openSettings(rowId)}
          >
            <Pencil />
          </IconButton>
        }
      />
      <Panel.Body gap="lg">
        <CopyField
          label={intl.formatMessage(messages.pathLabel)}
          labelPosition="top"
          value={path}
        />
        {link ? (
          <CopyField
            label={intl.formatMessage(messages.linkLabel)}
            labelPosition="top"
            value={link}
          />
        ) : null}
      </Panel.Body>
      {dialog}
    </Panel.Root>
  )
}

interface DocumentAddressPanelProps {
  kind: 'document' | 'symbol'
  rowId: string
}

/** Path and public link of the open page or symbol, with an "Edit…" shortcut into its settings. */
export function DocumentAddressPanel({
  kind,
  rowId,
}: DocumentAddressPanelProps) {
  if (kind === 'symbol') {
    return (
      <AddressPanel
        descriptor={symbolTreeDescriptor}
        tree="symbol"
        rowId={rowId}
      />
    )
  }
  return (
    <AddressPanel
      descriptor={documentTreeDescriptor}
      tree="document"
      rowId={rowId}
    />
  )
}

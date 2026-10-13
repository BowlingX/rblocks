'use client'

import { useCallback, useMemo, useState } from 'react'

import { useQuery } from '@apollo/client/react'
import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { OauthClientRowFragment } from '#gql/graphql.js'

import { useQueryRefresh } from '#cms/apollo/use-query-refresh.js'
import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useFragment } from '#gql/fragment-masking.js'
import { Button } from '#ui/button'
import {
  type ConfirmCopy,
  Dialog,
  useDialogSubject,
  useKindConfirm,
} from '#ui/dialog'
import { ListToolbar } from '#ui/list-toolbar'

import layout from '../admin-layout.module.css'
import {
  AdminOauthClientsQuery,
  OauthClientRowFragment as ClientFragment,
} from '../operations.js'
import { ClientSecretDialog } from './client-secret-dialog.js'
import { ClientsGrid } from './clients-grid.js'
import { messages } from './clients.lang.js'
import { CreateClientDialog } from './create-client-dialog.js'
import { EditClientDialog } from './edit-client-dialog.js'
import { clientName, useClientActions } from './use-client-actions.js'

type ConfirmKind = 'rotate' | 'delete'

const COPY: Record<ConfirmKind, ConfirmCopy> = {
  rotate: {
    title: messages.confirmRotateTitle,
    description: messages.confirmRotateDescription,
    action: messages.actionRotate,
  },
  delete: {
    title: messages.confirmDeleteTitle,
    description: messages.confirmDeleteDescription,
    action: messages.actionDelete,
    destructive: true,
  },
}

const clientValues = (client: OauthClientRowFragment) => ({
  name: clientName(client),
})

export interface ClientsSectionProps {
  /** Opens the audit timeline of a machine client; hidden when absent. */
  onShowActivity?: (client: OauthClientRowFragment) => void
}

export function ClientsSection({ onShowActivity }: ClientsSectionProps) {
  const intl = useIntl()
  const listQuery = useQuery(AdminOauthClientsQuery, {
    fetchPolicy: 'cache-and-network',
  })
  const { data, loading } = listQuery
  const refresh = useQueryRefresh(listQuery, data !== undefined)
  const clients = useFragment(
    ClientFragment,
    useCompactNodes(data?.managedOauthClients?.nodes),
  )
  const actions = useClientActions()
  const editDialog = useDialogSubject<OauthClientRowFragment>()
  const [createOpen, setCreateOpen] = useState(false)
  const runConfirmed = useCallback(
    (kind: ConfirmKind, client: OauthClientRowFragment) =>
      kind === 'rotate'
        ? actions.rotateSecret(client)
        : actions.deleteClient(client),
    [actions],
  )
  const confirm = useKindConfirm(COPY, runConfirmed, clientValues)

  const openCreate = useCallback(() => setCreateOpen(true), [])
  const closeCreate = useCallback(() => setCreateOpen(false), [])
  const { request } = confirm
  const requestRotate = useMemo(() => request('rotate'), [request])
  const requestDelete = useMemo(() => request('delete'), [request])
  const createButton = (
    <Button
      variant="primary"
      size="sm"
      startIcon={<Plus />}
      onClick={openCreate}
    >
      {intl.formatMessage(messages.create)}
    </Button>
  )

  return (
    <div className={layout['section']}>
      <ListToolbar actions={createButton} />
      <ClientsGrid
        refresh={refresh}
        clients={clients}
        loading={loading && clients.length === 0}
        onEdit={editDialog.show}
        onRotate={requestRotate}
        onToggle={actions.toggle}
        onDelete={requestDelete}
        onShowActivity={onShowActivity}
        emptyAction={createButton}
      />
      <CreateClientDialog
        open={createOpen}
        onClose={closeCreate}
        onCreated={actions.showSecret}
      />
      <EditClientDialog
        open={editDialog.open}
        client={editDialog.subject}
        onClose={editDialog.close}
        onOpenChangeComplete={editDialog.onOpenChangeComplete}
      />
      <ClientSecretDialog dialog={actions.secretDialog} />
      <Dialog.Confirm {...confirm.dialog} />
    </div>
  )
}

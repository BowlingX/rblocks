'use client'

import { useCallback, useMemo, useState } from 'react'

import { useQuery } from '@apollo/client/react'
import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { OauthClientRowFragment } from '#gql/graphql.js'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useFragment } from '#gql/fragment-masking.js'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { ListToolbar } from '#ui/list-toolbar'

import {
  AdminOauthClientsQuery,
  OauthClientRowFragment as ClientFragment,
} from '../operations.js'
import styles from '../styles.module.css'
import { useKindConfirm } from '../use-kind-confirm.js'
import { ClientSecretDialog } from './client-secret-dialog.js'
import { ClientsGrid } from './clients-grid.js'
import { messages } from './clients.lang.js'
import { CreateClientDialog } from './create-client-dialog.js'
import { useClientActions } from './use-client-actions.js'

type ConfirmKind = 'rotate' | 'delete'

const COPY = {
  rotate: {
    title: messages.confirmRotateTitle,
    description: messages.confirmRotateDescription,
    action: messages.actionRotate,
  },
  delete: {
    title: messages.confirmDeleteTitle,
    description: messages.confirmDeleteDescription,
    action: messages.actionDelete,
  },
} as const

export function ClientsSection() {
  const intl = useIntl()
  const { data, loading } = useQuery(AdminOauthClientsQuery, {
    fetchPolicy: 'cache-and-network',
  })
  const clients = useFragment(
    ClientFragment,
    useCompactNodes(data?.managedOauthClients?.nodes),
  )
  const actions = useClientActions()
  const [createOpen, setCreateOpen] = useState(false)
  const runConfirmed = useCallback(
    (kind: ConfirmKind, client: OauthClientRowFragment) =>
      kind === 'rotate'
        ? actions.rotateSecret(client)
        : actions.deleteClient(client),
    [actions],
  )
  const confirm = useKindConfirm<ConfirmKind, OauthClientRowFragment>(
    runConfirmed,
  )

  const openCreate = useCallback(() => setCreateOpen(true), [])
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
  const pending = confirm.pending
  const copy = COPY[pending?.kind ?? 'delete']
  const name = pending?.item.name ?? pending?.item.clientId ?? ''

  return (
    <div className={styles['section']}>
      <ListToolbar actions={createButton} />
      <ClientsGrid
        clients={clients}
        loading={loading && clients.length === 0}
        onRotate={requestRotate}
        onToggle={actions.toggle}
        onDelete={requestDelete}
        emptyAction={createButton}
      />
      <CreateClientDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={actions.setSecret}
      />
      <ClientSecretDialog
        open={actions.secretOpen}
        secret={actions.secret}
        onClose={actions.clearSecret}
        onOpenChangeComplete={actions.onSecretClosed}
      />
      <Dialog.Confirm
        open={confirm.open}
        onOpenChange={confirm.onOpenChange}
        onOpenChangeComplete={confirm.onOpenChangeComplete}
        title={intl.formatMessage(copy.title, { name })}
        description={intl.formatMessage(copy.description)}
        confirmLabel={intl.formatMessage(copy.action)}
        variant={pending?.kind === 'delete' ? 'destructive' : 'default'}
        onConfirm={confirm.onConfirm}
      />
    </div>
  )
}

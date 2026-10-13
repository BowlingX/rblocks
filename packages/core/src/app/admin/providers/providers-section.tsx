'use client'

import { useCallback, useMemo } from 'react'

import { useQuery } from '@apollo/client/react'
import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { IdentityProviderRowFragment } from '#gql/graphql.js'

import { useQueryRefresh } from '#cms/apollo/use-query-refresh.js'
import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useFragment } from '#gql/fragment-masking.js'
import { Button } from '#ui/button'
import { type ConfirmCopy, Dialog, useKindConfirm } from '#ui/dialog'
import { ListToolbar } from '#ui/list-toolbar'

import layout from '../admin-layout.module.css'
import {
  AdminIdentityProvidersQuery,
  IdentityProviderRowFragment as ProviderFragment,
} from '../operations.js'
import { ProviderFormDialog } from './provider-form-dialog.js'
import { ProvidersGrid } from './providers-grid.js'
import { messages } from './providers.lang.js'
import { useProviderActions } from './use-provider-actions.js'
import { useProviderForm } from './use-provider-form.js'

const COPY: Record<'delete', ConfirmCopy> = {
  delete: {
    title: messages.confirmDeleteTitle,
    description: messages.confirmDeleteDescription,
    action: messages.actionDelete,
    destructive: true,
  },
}

const providerValues = (provider: IdentityProviderRowFragment) => ({
  name: provider.displayName,
})

export function ProvidersSection() {
  const intl = useIntl()
  const listQuery = useQuery(AdminIdentityProvidersQuery, {
    fetchPolicy: 'cache-and-network',
  })
  const { data, loading } = listQuery
  const refresh = useQueryRefresh(listQuery, data !== undefined)
  const providers = useFragment(
    ProviderFragment,
    useCompactNodes(data?.identityProviders?.nodes),
  )
  const actions = useProviderActions()
  const form = useProviderForm()
  const { deleteProvider } = actions
  const confirm = useKindConfirm(
    COPY,
    useCallback(
      (_kind: 'delete', provider: IdentityProviderRowFragment) =>
        deleteProvider(provider),
      [deleteProvider],
    ),
    providerValues,
  )

  const { request } = confirm
  const requestDelete = useMemo(() => request('delete'), [request])

  const addButton = (
    <Button
      variant="primary"
      size="sm"
      startIcon={<Plus />}
      onClick={form.openCreate}
    >
      {intl.formatMessage(messages.add)}
    </Button>
  )

  return (
    <div className={layout['section']}>
      <ListToolbar actions={addButton} />
      <ProvidersGrid
        refresh={refresh}
        providers={providers}
        loading={loading && providers.length === 0}
        onEdit={form.openEdit}
        onToggle={actions.toggle}
        onDelete={requestDelete}
        emptyAction={addButton}
      />
      <ProviderFormDialog
        open={form.open}
        onClose={form.close}
        onOpenChangeComplete={form.onOpenChangeComplete}
        provider={form.editing}
      />
      <Dialog.Confirm {...confirm.dialog} />
    </div>
  )
}

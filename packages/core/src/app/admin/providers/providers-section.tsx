'use client'

import { useCallback, useMemo } from 'react'

import { useQuery } from '@apollo/client/react'
import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { IdentityProviderRowFragment } from '#gql/graphql.js'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useFragment } from '#gql/fragment-masking.js'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { ListToolbar } from '#ui/list-toolbar'

import type { ConfirmCopy } from '../use-kind-confirm.js'

import layout from '../admin-layout.module.css'
import {
  AdminIdentityProvidersQuery,
  IdentityProviderRowFragment as ProviderFragment,
} from '../operations.js'
import { useKindConfirm } from '../use-kind-confirm.js'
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
  const { data, loading } = useQuery(AdminIdentityProvidersQuery, {
    fetchPolicy: 'cache-and-network',
  })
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

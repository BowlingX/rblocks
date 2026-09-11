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

import {
  AdminIdentityProvidersQuery,
  IdentityProviderRowFragment as ProviderFragment,
} from '../operations.js'
import styles from '../styles.module.css'
import { useKindConfirm } from '../use-kind-confirm.js'
import { ProviderFormDialog } from './provider-form-dialog.js'
import { ProvidersGrid } from './providers-grid.js'
import { messages } from './providers.lang.js'
import { useProviderActions } from './use-provider-actions.js'
import { useProviderForm } from './use-provider-form.js'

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
  const confirm = useKindConfirm<'delete', IdentityProviderRowFragment>(
    useCallback(
      (_kind, provider) => actions.deleteProvider(provider),
      [actions],
    ),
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
    <div className={styles['section']}>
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
        onOpenChange={form.close}
        onOpenChangeComplete={form.onOpenChangeComplete}
        provider={form.editing}
      />
      <Dialog.Confirm
        open={confirm.open}
        onOpenChange={confirm.onOpenChange}
        onOpenChangeComplete={confirm.onOpenChangeComplete}
        title={intl.formatMessage(messages.confirmDeleteTitle, {
          name: confirm.pending?.item.displayName ?? '',
        })}
        description={intl.formatMessage(messages.confirmDeleteDescription)}
        confirmLabel={intl.formatMessage(messages.actionDelete)}
        variant="destructive"
        onConfirm={confirm.onConfirm}
      />
    </div>
  )
}

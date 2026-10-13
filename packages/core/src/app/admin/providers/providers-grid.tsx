'use client'

import { type ReactNode, useMemo } from 'react'

import { Pencil, Power, Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { IdentityProviderRowFragment } from '#gql/graphql.js'
import type { CellContext, DataGridRefresh } from '#ui/data-grid'

import { BadgeList } from '#ui/badge'
import {
  DataGrid,
  createActionsColumn,
  createDataGridColumns,
  useDataGridCount,
} from '#ui/data-grid'
import { EmptyState } from '#ui/empty-state'

import { EnabledCell, IdCell } from '../cells.js'
import { messages } from './providers.lang.js'
import { roleMappingFromJson } from './role-mapping.js'

export interface ProvidersGridProps {
  providers: readonly IdentityProviderRowFragment[]
  loading: boolean
  onEdit: (provider: IdentityProviderRowFragment) => void
  onToggle: (provider: IdentityProviderRowFragment) => void
  onDelete: (provider: IdentityProviderRowFragment) => void
  emptyAction?: ReactNode
  /** Spins the refresh button while rows reload in the background, and refreshes them on click. */
  refresh?: DataGridRefresh
}

type Cell = CellContext<IdentityProviderRowFragment, unknown>

function DomainsCell({ row }: Cell) {
  const intl = useIntl()
  const { allowedDomains } = row.original
  const domains = useMemo(
    () =>
      (allowedDomains ?? []).filter(
        (domain): domain is string => domain !== null,
      ),
    [allowedDomains],
  )
  if (domains.length === 0) {
    return <span>{intl.formatMessage(messages.anyDomain)}</span>
  }
  return <BadgeList values={domains} />
}

function MappingCell({ row }: Cell) {
  const intl = useIntl()
  const mapping = roleMappingFromJson(row.original.roleMapping)
  return (
    <span>
      {mapping.claim
        ? intl.formatMessage(messages.mappingSummary, {
            count: mapping.rules?.length ?? 0,
            claim: mapping.claim,
          })
        : intl.formatMessage(messages.noMapping)}
    </span>
  )
}

const rowId = (provider: IdentityProviderRowFragment) => provider.rowId

export function ProvidersGrid({
  providers,
  loading,
  onEdit,
  onToggle,
  onDelete,
  emptyAction,
  refresh,
}: ProvidersGridProps) {
  const intl = useIntl()
  const columns = useMemo(
    () =>
      createDataGridColumns<IdentityProviderRowFragment>([
        {
          accessorKey: 'displayName',
          header: intl.formatMessage(messages.colName),
          size: 160,
        },
        {
          id: 'providerId',
          accessorFn: (provider) => provider.providerId,
          header: intl.formatMessage(messages.colProviderId),
          size: 170,
          cell: IdCell,
        },
        {
          accessorKey: 'issuer',
          header: intl.formatMessage(messages.colIssuer),
          minSize: 180,
        },
        {
          id: 'enabled',
          accessorFn: (provider) => provider.enabled,
          header: intl.formatMessage(messages.colStatus),
          size: 110,
          cell: EnabledCell,
        },
        {
          id: 'domains',
          enableSorting: false,
          header: intl.formatMessage(messages.colDomains),
          size: 200,
          cell: DomainsCell,
        },
        {
          id: 'mapping',
          enableSorting: false,
          header: intl.formatMessage(messages.colMapping),
          size: 160,
          cell: MappingCell,
        },
        createActionsColumn<IdentityProviderRowFragment>((provider) => [
          {
            id: 'edit',
            label: intl.formatMessage(messages.actionEdit),
            icon: <Pencil />,
            onSelect: () => onEdit(provider),
          },
          {
            id: 'toggle',
            label: intl.formatMessage(
              provider.enabled ? messages.actionDisable : messages.actionEnable,
            ),
            icon: <Power />,
            onSelect: () => onToggle(provider),
          },
          {
            id: 'delete',
            label: intl.formatMessage(messages.actionDelete),
            icon: <Trash2 />,
            tone: 'destructive',
            onSelect: () => onDelete(provider),
          },
        ]),
      ]),
    [intl, onEdit, onToggle, onDelete],
  )

  const count = useDataGridCount(messages.providerCount)

  return (
    <DataGrid.Root<IdentityProviderRowFragment>
      fill
      count={count}
      aria-label={intl.formatMessage(messages.gridLabel)}
      columns={columns}
      data={providers as IdentityProviderRowFragment[]}
      getRowId={rowId}
      fluidColumnId="issuer"
      isLoading={loading}
      {...refresh}
      emptyState={
        <EmptyState
          title={intl.formatMessage(messages.emptyTitle)}
          description={intl.formatMessage(messages.emptyDescription)}
          action={emptyAction}
        />
      }
    />
  )
}

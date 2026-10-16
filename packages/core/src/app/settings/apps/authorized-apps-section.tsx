'use client'

import { useCallback, useMemo } from 'react'

import { useMutation, useQuery } from '@apollo/client/react'
import { cx } from 'cva'
import { Unplug } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AuthorizedAppsQuery as AuthorizedAppsResult } from '#gql/graphql.js'
import type { CellContext } from '#ui/data-grid'

import { scopeLabel } from '#app/auth/authorize-app/scope-label.js'
import { useQueryRefresh } from '#cms/apollo/use-query-refresh.js'
import {
  compactNodes,
  useCompactNodes,
} from '#cms/restore/use-compact-nodes.js'
import { useActionToast } from '#errors/use-action-toast.js'
import { Alert } from '#ui/alert'
import { BadgeList } from '#ui/badge'
import {
  DataGrid,
  createActionsColumn,
  createDataGridColumns,
  createDateColumn,
  useDataGridCount,
} from '#ui/data-grid'
import { type ConfirmCopy, Dialog, useConfirmAction } from '#ui/dialog'
import { EmptyState } from '#ui/empty-state'

import layout from '../settings-layout.module.css'
import { messages } from './authorized-apps-section.lang.js'
import { AuthorizedAppsQuery, RevokeAppAccessMutation } from './operations.js'

export type AuthorizedApp = NonNullable<
  NonNullable<AuthorizedAppsResult['authorizedApps']>['nodes'][number]
>

const REVOKE_COPY: ConfirmCopy = {
  title: messages.confirmRevokeTitle,
  description: messages.confirmRevokeDescription,
  action: messages.revoke,
  destructive: true,
}

const appName = (app: AuthorizedApp) => app.name || app.clientId

const getRowId = (app: AuthorizedApp) => app.clientId

function AccessCell({ row }: CellContext<AuthorizedApp, unknown>) {
  const intl = useIntl()
  const { scopes } = row.original
  const labels = useMemo(
    () => compactNodes(scopes).map((scope) => scopeLabel(intl, scope)),
    [scopes, intl],
  )
  return <BadgeList values={labels} />
}

function useRevoke() {
  const intl = useIntl()
  const run = useActionToast(messages.revokeFailed)
  const [revoke] = useMutation(RevokeAppAccessMutation, {
    refetchQueries: [{ query: AuthorizedAppsQuery }],
  })
  const revokeConfirmed = useCallback(
    (app: AuthorizedApp) =>
      run(
        () => revoke({ variables: { clientId: app.clientId } }),
        intl.formatMessage(messages.revoked),
      ),
    [run, revoke, intl],
  )
  return useConfirmAction(REVOKE_COPY, revokeConfirmed, (app) => ({
    app: appName(app),
  }))
}

function useAppColumns(revoke: (app: AuthorizedApp) => void) {
  const intl = useIntl()
  return useMemo(
    () =>
      createDataGridColumns<AuthorizedApp>([
        {
          id: 'app',
          accessorFn: appName,
          header: intl.formatMessage(messages.colApp),
          minSize: 140,
        },
        {
          id: 'access',
          header: intl.formatMessage(messages.colAccess),
          size: 180,
          cell: AccessCell,
        },
        createDateColumn<AuthorizedApp>({
          id: 'grantedAt',
          header: intl.formatMessage(messages.colAuthorized),
          accessorFn: (app) => app.grantedAt,
        }),
        createDateColumn<AuthorizedApp>({
          id: 'lastUsedAt',
          header: intl.formatMessage(messages.colLastUsed),
          accessorFn: (app) => app.lastUsedAt,
        }),
        createActionsColumn<AuthorizedApp>((app) => [
          {
            id: 'revoke',
            label: intl.formatMessage(messages.revoke),
            icon: <Unplug />,
            tone: 'destructive',
            onSelect: () => revoke(app),
          },
        ]),
      ]),
    [intl, revoke],
  )
}

/** The applications the signed-in user authorized to act on their behalf, each of which can be revoked. */
export function AuthorizedAppsSection() {
  const intl = useIntl()
  const listQuery = useQuery(AuthorizedAppsQuery, {
    fetchPolicy: 'cache-and-network',
  })
  const { data, loading, error } = listQuery
  const refresh = useQueryRefresh(listQuery, data !== undefined)
  const apps = useCompactNodes(data?.authorizedApps?.nodes)
  const { request, dialog } = useRevoke()
  const columns = useAppColumns(request)
  const count = useDataGridCount(messages.appCount)

  return (
    <>
      <div className={cx(layout['tabContent'], layout['gridSection'])}>
        {error ? (
          <Alert variant="destructive">
            {intl.formatMessage(messages.loadFailed)}
          </Alert>
        ) : (
          <DataGrid.Root<AuthorizedApp>
            aria-label={intl.formatMessage(messages.gridLabel)}
            fill
            columns={columns}
            data={apps}
            getRowId={getRowId}
            fluidColumnId="app"
            enableSorting={false}
            isLoading={loading && data === undefined}
            {...refresh}
            skeletonRows={2}
            count={count}
            emptyState={
              <EmptyState title={intl.formatMessage(messages.empty)} />
            }
          />
        )}
      </div>
      <Dialog.Confirm {...dialog} />
    </>
  )
}

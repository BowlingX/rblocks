'use client'

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { cx } from 'cva'
import { type LucideIcon, LogOut } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import type { SessionRow } from '#app/auth/reauthenticate-client.js'

import { toAuthError } from '#app/auth/auth-error-messages.js'
import {
  useAuthClient,
  useListSessions,
  useSession,
} from '#app/auth/client.jsx'
import { requestReauth } from '#app/auth/reauth/reauth-store.js'
import { isSessionNotFresh } from '#app/auth/reauth/with-fresh-session.js'
import { useActionToast } from '#errors/use-action-toast.js'
import { Alert } from '#ui/alert'
import { Badge } from '#ui/badge'
import { Button } from '#ui/button'
import {
  type CellContext,
  DataGrid,
  createActionsColumn,
  createDataGridColumns,
  createDateColumn,
  useDataGridCount,
} from '#ui/data-grid'
import { type ConfirmCopy, Dialog, useKindConfirm } from '#ui/dialog'
import { inlineRow } from '#ui/shared/inline-row.js'
import { Text } from '#ui/text'

import layout from '../settings-layout.module.css'
import { compactIpAddress } from './compact-ip-address.js'
import {
  describeUserAgent,
  loadUserAgentParser,
} from './describe-user-agent.js'
import { messages } from './sessions-section.lang.js'
import styles from './sessions-section.module.css'

type SignOutKind = 'session' | 'others'

const SIGN_OUT_COPY: Record<SignOutKind, ConfirmCopy> = {
  session: {
    title: messages.confirmSignOutTitle,
    description: messages.confirmSignOutDescription,
    action: messages.signOut,
    destructive: true,
  },
  others: {
    title: messages.confirmSignOutOthersTitle,
    description: messages.confirmSignOutOthersDescription,
    action: messages.signOut,
    destructive: true,
  },
}

interface SessionGridRow {
  id: string
  token: string
  device: string
  Icon: LucideIcon
  ipAddress: string | null
  updatedAt: Date | string
  current: boolean
}

const getRowId = (row: SessionGridRow) => row.id

const signOutValues = (row: SessionGridRow | null) => ({ device: row?.device })

type UserAgentParser = Awaited<ReturnType<typeof loadUserAgentParser>>

/** The user agent parser, undefined until its chunk load settles and null when it failed. */
function useUserAgentParser() {
  const [parser, setParser] = useState<UserAgentParser | null>()
  useEffect(() => {
    let active = true
    const load = async () => {
      const loaded = await loadUserAgentParser().catch(() => null)
      if (active) startTransition(() => setParser(() => loaded))
    }
    void load()
    return () => {
      active = false
    }
  }, [])
  return parser
}

function toGridRow(
  parser: UserAgentParser | null,
  session: SessionRow,
  currentToken: string | undefined,
  intl: IntlShape,
): SessionGridRow {
  const { browser, os, Icon } = describeUserAgent(parser, session.userAgent)
  const device =
    browser && os
      ? intl.formatMessage(messages.browserOnOs, { browser, os })
      : browser || os || intl.formatMessage(messages.unknownDevice)
  return {
    id: session.id,
    token: session.token,
    device,
    Icon,
    ipAddress: compactIpAddress(session.ipAddress),
    updatedAt: session.updatedAt,
    current: session.token === currentToken,
  }
}

function byCurrentThenRecent(a: SessionGridRow, b: SessionGridRow) {
  if (a.current !== b.current) return a.current ? -1 : 1
  return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
}

function DeviceCell({ row }: CellContext<SessionGridRow, unknown>) {
  const { device, Icon } = row.original
  return (
    <span className={inlineRow()}>
      <Icon className={styles['icon']} aria-hidden />
      <Text render={<span />} size="sm" truncate>
        {device}
      </Text>
    </span>
  )
}

function IpAddressCell({ row }: CellContext<SessionGridRow, unknown>) {
  const intl = useIntl()
  const { ipAddress, current } = row.original
  if (!current) return ipAddress
  return (
    <Badge variant="success" title={ipAddress ?? undefined}>
      {intl.formatMessage(messages.thisDevice)}
    </Badge>
  )
}

/** Signs out one session, or all others when the row is null, behind a confirmation. */
function useSignOut() {
  const intl = useIntl()
  const authClient = useAuthClient()
  const run = useActionToast(messages.signOutFailed)
  const signOut = useCallback(
    (_kind: SignOutKind, row: SessionGridRow | null) =>
      run(
        async () => {
          const { error } = row
            ? await authClient.revokeSession({ token: row.token })
            : await authClient.revokeOtherSessions()
          if (error) throw toAuthError(intl, error)
        },
        intl.formatMessage(row ? messages.signedOut : messages.othersSignedOut),
      ),
    [run, authClient, intl],
  )
  return useKindConfirm(SIGN_OUT_COPY, signOut, signOutValues)
}

function useSessionColumns(request: ReturnType<typeof useSignOut>['request']) {
  const intl = useIntl()
  return useMemo(() => {
    const signOut = request('session')
    return createDataGridColumns<SessionGridRow>([
      {
        id: 'device',
        header: intl.formatMessage(messages.colDevice),
        minSize: 110,
        cell: DeviceCell,
      },
      {
        id: 'ipAddress',
        header: intl.formatMessage(messages.colIpAddress),
        size: 120,
        cell: IpAddressCell,
      },
      createDateColumn<SessionGridRow>({
        id: 'lastActive',
        header: intl.formatMessage(messages.colLastActive),
        accessorFn: (row) => new Date(row.updatedAt).toISOString(),
        size: 100,
      }),
      createActionsColumn<SessionGridRow>((row) =>
        row.current
          ? []
          : [
              {
                id: 'signOut',
                label: intl.formatMessage(messages.signOut),
                icon: <LogOut />,
                onSelect: () => signOut(row),
              },
            ],
      ),
    ])
  }, [intl, request])
}

const NO_ROWS: SessionGridRow[] = []

/** Grid rows for the listed sessions, current device first; null while the parser loads. */
function useSessionRows(sessions: SessionRow[] | null | undefined) {
  const intl = useIntl()
  const parser = useUserAgentParser()
  const { data: currentSession } = useSession()
  const currentToken = currentSession?.session.token
  return useMemo(() => {
    if (parser === undefined) return null
    return (sessions ?? [])
      .map((session) => toGridRow(parser, session, currentToken, intl))
      .toSorted(byCurrentThenRecent)
  }, [parser, sessions, currentToken, intl])
}

function ConfirmToViewBanner({ onConfirmed }: { onConfirmed: () => void }) {
  const intl = useIntl()
  const confirmIdentity = useCallback(async () => {
    if (await requestReauth()) onConfirmed()
  }, [onConfirmed])
  return (
    <Alert
      variant="info"
      layout="banner"
      action={
        <Button variant="secondary" size="sm" onClick={confirmIdentity}>
          {intl.formatMessage(messages.confirmIdentity)}
        </Button>
      }
    >
      {intl.formatMessage(messages.confirmToView)}
    </Alert>
  )
}

function SignOutOthersButton({
  rows,
  request,
}: {
  rows: readonly SessionGridRow[]
  request: ReturnType<typeof useSignOut>['request']
}) {
  const intl = useIntl()
  const signOutOthers = useCallback(() => request('others')(null), [request])
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={!rows.some((row) => !row.current)}
      onClick={signOutOthers}
    >
      {intl.formatMessage(messages.signOutOthers)}
    </Button>
  )
}

/** The signed-in user's sessions, each other one of which can be signed out. */
export function SessionsSection() {
  const intl = useIntl()
  const {
    data: sessions,
    error,
    isPending,
    isRefetching,
    refetch,
  } = useListSessions()
  const refresh = useCallback(() => {
    void refetch()
  }, [refetch])
  const parsedRows = useSessionRows(sessions)
  const rows = parsedRows ?? NO_ROWS
  const { request, dialog } = useSignOut()
  const columns = useSessionColumns(request)
  const count = useDataGridCount(messages.sessionCount)
  const stale = isSessionNotFresh({ error })

  return (
    <>
      {stale ? <ConfirmToViewBanner onConfirmed={refetch} /> : null}
      <div className={cx(layout['tabContent'], layout['gridSection'])}>
        {error && !stale ? (
          <Alert variant="destructive">
            {intl.formatMessage(messages.loadFailed)}
          </Alert>
        ) : null}
        {error ? null : (
          <DataGrid.Root<SessionGridRow>
            aria-label={intl.formatMessage(messages.gridLabel)}
            fill
            columns={columns}
            data={rows}
            getRowId={getRowId}
            fluidColumnId="device"
            enableSorting={false}
            isLoading={isPending || !parsedRows}
            isRefreshing={isRefetching}
            onRefresh={refresh}
            skeletonRows={3}
            count={count}
            footerActions={
              <SignOutOthersButton rows={rows} request={request} />
            }
          />
        )}
      </div>
      <Dialog.Confirm {...dialog} />
    </>
  )
}

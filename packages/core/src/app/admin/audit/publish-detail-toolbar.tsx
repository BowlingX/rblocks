'use client'

import { useCallback, useMemo } from 'react'

import { Ellipsis } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import type { AuditPublishChangeOptionFragment as ChangeOption } from '#gql/graphql.js'

import { type DiffLayout, DiffLayoutToggle } from '#cms/content-diff'
import { AvatarStack } from '#ui/avatar-stack'
import { AsyncCombobox } from '#ui/form/combobox'
import { IconButton } from '#ui/icon-button'
import { Popover } from '#ui/popover'
import { Text } from '#ui/text'
import { Toolbar } from '#ui/toolbar'
import { BOT_BADGE, machineClientName } from '#ui/user-badge'

import type { PublishDetail } from './publish-detail-types.js'

import { messages } from './audit.lang.js'
import styles from './audit.module.css'
import { useChangeSearch } from './use-change-search.js'

const SUMMARY_POSITIONER = { align: 'end' as const }

export function SummaryPopover({ detail }: { detail: PublishDetail }) {
  const intl = useIntl()
  const changes = detail.treeChangesDetail
  return (
    <Popover
      title={detail.comment || intl.formatMessage(messages.detailNoComment)}
      positionerProps={SUMMARY_POSITIONER}
      tooltip={intl.formatMessage(messages.detailSummary)}
      renderTrigger={
        <Toolbar.Button
          render={
            <IconButton
              aria-label={intl.formatMessage(messages.detailSummary)}
            />
          }
        />
      }
      triggerContent={<Ellipsis />}
    >
      <Text variant="secondary" size="sm">
        {intl.formatMessage(messages.detailCounts, {
          applied: detail.appliedCount,
          failed: detail.failedCount,
          skipped: detail.skippedCount,
          total: detail.opCount,
        })}
      </Text>
      {changes ? (
        <Text variant="secondary" size="sm">
          {intl.formatMessage(messages.detailTreeChanges, {
            added: changes.add.length,
            moved: changes.move.length,
            renamed: changes.renameSlug.length,
            updated: changes.updateMetadata.length,
            deleted: changes.delete.length,
          })}
        </Text>
      ) : null}
    </Popover>
  )
}

type Contributor = PublishDetail['contributorProfiles']['nodes'][number]

function contributorItem(user: Contributor, intl: IntlShape) {
  if (!user?.rowId || !user.name) return []
  const machine = user.kind === 'machine'
  return [
    {
      id: user.rowId,
      name: machine ? machineClientName(intl, user.name) : user.name,
      src: user.image ?? undefined,
      ...(machine ? { badge: BOT_BADGE } : {}),
    },
  ]
}

export function ContributorAvatars({ detail }: { detail: PublishDetail }) {
  const intl = useIntl()
  const contributors = detail.contributorProfiles.nodes
  const items = useMemo(
    () => contributors.flatMap((user) => contributorItem(user, intl)),
    [contributors, intl],
  )
  return (
    <AvatarStack
      items={items}
      label={intl.formatMessage(messages.detailContributors)}
    />
  )
}

export interface DetailToolbarProps {
  auditId: string
  /** How many content changes the publish carried. */
  count: number
  /** The change shown first, which names the selection before any search. */
  initial: ChangeOption | null
  /** Row id of the change whose diff is shown. */
  selected: string | null
  onSelect: (rowId: string) => void
  layout: DiffLayout
  onLayoutChange: (layout: DiffLayout) => void
}

export function DetailToolbar({
  auditId,
  count,
  initial,
  selected,
  onSelect,
  layout,
  onLayoutChange,
}: DetailToolbarProps) {
  const intl = useIntl()
  const changes = useChangeSearch(auditId, initial)
  const select = useCallback(
    (rowId: string | null) => {
      if (rowId) onSelect(rowId)
    },
    [onSelect],
  )
  const inputProps = useMemo(
    () => ({ 'aria-label': intl.formatMessage(messages.detailChange) }),
    [intl],
  )
  const hasChanges = count > 0
  return (
    <>
      {hasChanges ? (
        <AsyncCombobox<string>
          search={changes.search}
          resolve={changes.resolve}
          value={selected}
          onValueChange={select}
          minChars={0}
          searchPrompt={null}
          placeholder={intl.formatMessage(messages.detailSearchChanges, {
            count,
          })}
          inputProps={inputProps}
          className={styles['document']}
        />
      ) : null}
      <DiffLayoutToggle
        value={layout}
        onChange={onLayoutChange}
        disabled={!hasChanges}
      />
    </>
  )
}

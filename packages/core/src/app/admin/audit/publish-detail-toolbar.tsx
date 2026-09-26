'use client'

import { useMemo } from 'react'

import { Ellipsis } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import { type DiffLayout, DiffLayoutToggle } from '#cms/content-diff'
import { AvatarStack } from '#ui/avatar-stack'
import { Select } from '#ui/form/select'
import { IconButton } from '#ui/icon-button'
import { Popover } from '#ui/popover'
import { Text } from '#ui/text'
import { Toolbar } from '#ui/toolbar'
import { BOT_BADGE, machineClientName } from '#ui/user-badge'

import type { ContentDiff, PublishDetail } from './publish-detail-types.js'

import { withVariantName } from './audit-event-format.js'
import { messages } from './audit.lang.js'
import styles from './audit.module.css'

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

function diffLabel(
  diff: ContentDiff,
  names: ReadonlyMap<string, string>,
  intl: IntlShape,
) {
  const name =
    names.get(diff.documentId) ?? intl.formatMessage(messages.untitled)
  return withVariantName(name, diff.variantName, intl)
}

export interface DetailToolbarProps {
  detail: PublishDetail
  names: ReadonlyMap<string, string>
  /** Variant of the shown diff. */
  selected: string | null
  onSelect: (variantId: string | null) => void
  layout: DiffLayout
  onLayoutChange: (layout: DiffLayout) => void
}

export function DetailToolbar({
  detail,
  names,
  selected,
  onSelect,
  layout,
  onLayoutChange,
}: DetailToolbarProps) {
  const intl = useIntl()
  const documentOptions = useMemo(
    () =>
      detail.contentDiffsList.map((diff) => ({
        value: diff.variantId,
        label: diffLabel(diff, names, intl),
        description: diff.documentId,
      })),
    [detail.contentDiffsList, names, intl],
  )
  const documentTrigger = useMemo(
    () => ({ 'aria-label': intl.formatMessage(messages.detailDocument) }),
    [intl],
  )
  const hasDiffs = documentOptions.length > 0
  return (
    <>
      {hasDiffs ? (
        <Select
          options={documentOptions}
          value={selected}
          onValueChange={onSelect}
          triggerProps={documentTrigger}
          triggerWrapperClassName={styles['document']}
        />
      ) : null}
      <DiffLayoutToggle
        value={layout}
        onChange={onLayoutChange}
        disabled={!hasDiffs}
      />
    </>
  )
}

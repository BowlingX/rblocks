'use client'

import { useMemo } from 'react'

import { Ellipsis } from 'lucide-react'
import { useIntl } from 'react-intl'

import { type DiffLayout, DiffLayoutToggle } from '#cms/content-diff'
import { Select } from '#ui/form/select'
import { IconButton } from '#ui/icon-button'
import { Popover } from '#ui/popover'
import { Text } from '#ui/text'
import { Toolbar } from '#ui/toolbar'

import type { PublishDetail } from './publish-detail-types.js'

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

export interface DetailToolbarProps {
  detail: PublishDetail
  names: ReadonlyMap<string, string>
  documentId: string | null
  onDocumentChange: (documentId: string | null) => void
  layout: DiffLayout
  onLayoutChange: (layout: DiffLayout) => void
}

export function DetailToolbar({
  detail,
  names,
  documentId,
  onDocumentChange,
  layout,
  onLayoutChange,
}: DetailToolbarProps) {
  const intl = useIntl()
  const documentOptions = useMemo(
    () =>
      detail.contentDiffsList.map((diff) => ({
        value: diff.documentId,
        label:
          names.get(diff.documentId) ?? intl.formatMessage(messages.untitled),
        description: diff.documentId,
      })),
    [detail.contentDiffsList, names, intl],
  )
  const documentTrigger = useMemo(
    () => ({ 'aria-label': intl.formatMessage(messages.detailDocument) }),
    [intl],
  )
  return (
    <>
      <Select
        options={documentOptions}
        value={documentId}
        onValueChange={onDocumentChange}
        disabled={documentOptions.length === 0}
        triggerProps={documentTrigger}
        triggerWrapperClassName={styles['document']}
      />
      <DiffLayoutToggle value={layout} onChange={onLayoutChange} />
    </>
  )
}

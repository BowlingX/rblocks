'use client'

import { type ReactNode, useCallback, useMemo } from 'react'

import { Columns2, Ellipsis, Square } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Select } from '#ui/form/select'
import { IconButton } from '#ui/icon-button'
import { Popover } from '#ui/popover'
import { Text } from '#ui/text'
import { ToggleGroup } from '#ui/toggle-group'
import { Toolbar } from '#ui/toolbar'
import { Tooltip } from '#ui/tooltip'

import type { DiffLayout, PublishDetail } from './publish-detail-types.js'

import { messages } from './audit.lang.js'
import styles from './audit.module.css'

const SUMMARY_POSITIONER = { align: 'end' as const }

function SummaryPopover({ detail }: { detail: PublishDetail }) {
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

function LayoutToggle({
  value,
  icon,
  label,
}: {
  value: DiffLayout
  icon: ReactNode
  label: string
}) {
  const triggerProps = useMemo(
    () => ({
      render: (
        <Toolbar.Button
          render={
            <ToggleGroup.Item value={value} icon={icon} aria-label={label} />
          }
        />
      ),
    }),
    [value, icon, label],
  )
  return (
    <Tooltip trigger={null} triggerProps={triggerProps}>
      {label}
    </Tooltip>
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
  const layoutValue = useMemo(() => [layout], [layout])
  const handleLayout = useCallback(
    (value: string[]) => {
      if (value[0]) onLayoutChange(value[0] as DiffLayout)
    },
    [onLayoutChange],
  )
  return (
    <Toolbar.Root
      variant="flat"
      className={styles['toolbar']}
      aria-label={intl.formatMessage(messages.detailToolbar)}
    >
      <Select
        options={documentOptions}
        value={documentId}
        onValueChange={onDocumentChange}
        disabled={documentOptions.length === 0}
        triggerProps={documentTrigger}
        triggerWrapperClassName={styles['document']}
      />
      <ToggleGroup.Root value={layoutValue} onValueChange={handleLayout}>
        <LayoutToggle
          value="split"
          icon={<Columns2 />}
          label={intl.formatMessage(messages.layoutSplit)}
        />
        <LayoutToggle
          value="unified"
          icon={<Square />}
          label={intl.formatMessage(messages.layoutUnified)}
        />
      </ToggleGroup.Root>
      <div className={styles['toolbarEnd']}>
        <SummaryPopover detail={detail} />
      </div>
    </Toolbar.Root>
  )
}

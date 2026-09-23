'use client'

import { useCallback } from 'react'

import { useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'

import type { UsageRow } from './group-usages.js'

import { messages } from './references.lang.js'
import { UsageGrid } from './usage-grid.js'
import { usageWindow } from './usage-window.js'
import { useNodeUsages } from './use-node-usages.js'

export type UsageImpact = 'asset' | 'document'

/** Which references deleting a document breaks: links recover with a restore, symbol embeds do not. */
function documentAffects(rows: readonly UsageRow[]) {
  const embeds = rows.some((row) => row.kinds.includes('symbol'))
  const links = rows.some((row) => row.kinds.includes('link'))
  if (embeds && links) return 'both'
  return embeds ? 'embeds' : 'links'
}

type ConfirmProps = Parameters<typeof Dialog.Confirm>[0]

export interface UsageConfirmProps extends Omit<
  ConfirmProps,
  'children' | 'banner' | 'className' | 'confirmLoading'
> {
  /** Tree node whose subtree the action removes; null while no item is selected. */
  nodeId: string | null
  impact: UsageImpact
}

/**
 * Delete confirmation that first checks which documents still reference the
 * node's subtree. Confirming stays possible: found references only warn.
 */
export function UsageConfirm({
  nodeId,
  impact,
  ...confirm
}: UsageConfirmProps) {
  const intl = useIntl()
  const usages = useNodeUsages(nodeId)
  const used = usages.rows.length > 0
  const { onOpenChange } = confirm
  const close = useCallback(() => onOpenChange(false), [onOpenChange])

  if (usages.loading) return <Dialog.Confirm {...confirm} confirmLoading />

  if (usages.error) {
    return (
      <Dialog.Confirm
        {...confirm}
        banner={
          <Dialog.Banner
            variant="warning"
            title={intl.formatMessage(messages.checkFailedBanner)}
          >
            {intl.formatMessage(messages.checkFailed)}
          </Dialog.Banner>
        }
      />
    )
  }

  if (!used) return <Dialog.Confirm {...confirm} />

  return (
    <Dialog.Confirm
      {...confirm}
      description={null}
      className={usageWindow}
      banner={
        <Dialog.Banner
          variant="warning"
          title={intl.formatMessage(messages.usedBanner, {
            count: usages.totalCount,
          })}
        >
          {impact === 'asset'
            ? intl.formatMessage(messages.assetImpact)
            : intl.formatMessage(messages.documentImpact, {
                affects: documentAffects(usages.rows),
              })}
        </Dialog.Banner>
      }
    >
      <UsageGrid
        rows={usages.rows}
        hasNextPage={usages.hasNextPage}
        loadingMore={usages.loadingMore}
        onLoadMore={usages.loadMore}
        totalCount={usages.totalCount}
        loadedCount={usages.loadedCount}
        onNavigate={close}
      />
    </Dialog.Confirm>
  )
}

'use client'

import { useCallback } from 'react'

import { type IntlShape, useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'

import type { UsageRow } from './group-usages.js'

import { messages } from './references.lang.js'
import { UsageGrid } from './usage-grid.js'
import { type NodeUsages, useNodeUsages } from './use-node-usages.js'

type UsageImpact = 'asset' | 'document'

/** Which references deleting a document breaks: links recover with a restore, symbol embeds do not. */
function documentAffects(rows: readonly UsageRow[]) {
  const embeds = rows.some((row) => row.kinds.includes('symbol'))
  const links = rows.some((row) => row.kinds.includes('link'))
  if (embeds && links) return 'both'
  return embeds ? 'embeds' : 'links'
}

function impactBanner(
  usages: NodeUsages,
  impact: UsageImpact,
  intl: IntlShape,
) {
  if (usages.error) {
    return (
      <Dialog.Banner
        variant="warning"
        title={intl.formatMessage(messages.checkFailedBanner)}
      >
        {intl.formatMessage(messages.checkFailed)}
      </Dialog.Banner>
    )
  }
  return (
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
  )
}

type ConfirmProps = Parameters<typeof Dialog.Confirm>[0]

interface UsageConfirmProps extends Omit<
  ConfirmProps,
  'children' | 'banner' | 'size' | 'confirmLoading'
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
  const usages = useNodeUsages(nodeId, true)
  const used = usages.rows.length > 0
  const warn = !usages.loading && (used || usages.error !== undefined)
  const { onOpenChange } = confirm
  const close = useCallback(() => onOpenChange(false), [onOpenChange])

  return (
    <Dialog.Confirm
      {...confirm}
      description={used ? null : confirm.description}
      confirmLoading={usages.loading}
      size={used ? 'wide' : 'sm'}
      banner={warn ? impactBanner(usages, impact, intl) : null}
    >
      {used ? <UsageGrid usages={usages} onNavigate={close} /> : null}
    </Dialog.Confirm>
  )
}

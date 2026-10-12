'use client'

import { useCallback } from 'react'

import { type IntlShape, useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'

import type { UsageRow } from './group-usages.js'

import { messages } from './references.lang.js'
import { UsageGrid } from './usage-grid.js'
import {
  type NodeUsages,
  useItemUsages,
  useNodeUsages,
} from './use-node-usages.js'

type UsageImpact = 'asset' | 'document' | 'item'

const NO_FIELDS: readonly string[] = []

/** Which references deleting a document breaks: links recover with a restore, symbol embeds do not. */
function documentAffects(rows: readonly UsageRow[]) {
  const embeds = rows.some((row) => row.kinds.includes('symbol'))
  const links = rows.some((row) => row.kinds.includes('link'))
  if (embeds && links) return 'both'
  return embeds ? 'embeds' : 'links'
}

const IMPACT_MESSAGES = {
  asset: messages.assetImpact,
  item: messages.itemImpact,
}

function impactBanner(
  usages: NodeUsages,
  impact: UsageImpact,
  intl: IntlShape,
  removedFrom: readonly string[],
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
      {impact === 'document'
        ? intl.formatMessage(messages.documentImpact, {
            affects: documentAffects(usages.rows),
          })
        : intl.formatMessage(IMPACT_MESSAGES[impact])}
      {removedFrom.length > 0
        ? ` ${intl.formatMessage(messages.removedReferences, {
            fields: intl.formatList(removedFrom),
          })}`
        : null}
    </Dialog.Banner>
  )
}

type ConfirmProps = Parameters<typeof Dialog.Confirm>[0]

type UsageTarget =
  | {
      /** Tree node whose subtree the action removes; null while nothing is selected. */
      nodeId?: string | null
      impact: Exclude<UsageImpact, 'item'>
      itemIds?: never
      removedFrom?: never
    }
  | {
      /** Collection items the action removes, in place of `nodeId`; null while nothing is selected. */
      itemIds: readonly string[] | null
      /** Fields that lose their references to the items, e.g. `Blog posts › Category`. */
      removedFrom?: readonly string[]
      nodeId?: never
      impact?: never
    }

type UsageConfirmProps = Omit<
  ConfirmProps,
  'children' | 'banner' | 'size' | 'confirmLoading'
> &
  UsageTarget

/**
 * Delete confirmation that first checks what still references the node's
 * subtree or the collection item. Confirming stays possible: found references
 * only warn.
 */
export function UsageConfirm({
  nodeId = null,
  itemIds,
  impact,
  removedFrom = NO_FIELDS,
  ...confirm
}: UsageConfirmProps) {
  const intl = useIntl()
  const nodeUsages = useNodeUsages(nodeId, true)
  const itemUsages = useItemUsages(itemIds ?? null)
  const usages = itemIds === undefined ? nodeUsages : itemUsages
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
      banner={
        warn ? impactBanner(usages, impact ?? 'item', intl, removedFrom) : null
      }
    >
      {used ? <UsageGrid usages={usages} onNavigate={close} /> : null}
    </Dialog.Confirm>
  )
}

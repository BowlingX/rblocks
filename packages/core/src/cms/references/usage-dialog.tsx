'use client'

import { useCallback } from 'react'

import { useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'

import { messages } from './references.lang.js'
import { UsageGrid } from './usage-grid.js'
import { useNodeUsages } from './use-node-usages.js'

interface UsageDialogProps {
  /** Tree node (asset, page, symbol or template) whose subtree is looked up; null while closed. */
  nodeId: string | null
  /** `assetUsage` titles the dialog "Usage of", `referencedBy` "Referenced by". */
  variant: 'assetUsage' | 'referencedBy'
  name: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenChangeComplete?: (open: boolean) => void
}

/** Lists the documents that reference an asset or document, with links to open them. */
export function UsageDialog({
  nodeId,
  variant,
  name,
  open,
  onOpenChange,
  onOpenChangeComplete,
}: UsageDialogProps) {
  const intl = useIntl()
  const usages = useNodeUsages(nodeId, false)
  const close = useCallback(() => onOpenChange(false), [onOpenChange])
  const title = intl.formatMessage(
    variant === 'assetUsage' ? messages.usageTitle : messages.referencedByTitle,
    { name },
  )

  return (
    <Dialog.GridWindow
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
      title={title}
      banner={
        usages.error ? (
          <Dialog.Banner
            variant="warning"
            title={intl.formatMessage(messages.checkFailedBanner)}
          />
        ) : null
      }
    >
      <UsageGrid usages={usages} onNavigate={close} />
    </Dialog.GridWindow>
  )
}

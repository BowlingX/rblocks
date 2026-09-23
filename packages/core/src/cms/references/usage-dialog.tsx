'use client'

import { useCallback } from 'react'

import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'

import { messages } from './references.lang.js'
import { UsageGrid } from './usage-grid.js'
import { usageWindow } from './usage-window.js'
import { useNodeUsages } from './use-node-usages.js'

export interface UsageDialogProps {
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
  const usages = useNodeUsages(nodeId)
  const close = useCallback(() => onOpenChange(false), [onOpenChange])
  const title = intl.formatMessage(
    variant === 'assetUsage' ? messages.usageTitle : messages.referencedByTitle,
    { name },
  )

  return (
    <Dialog.Root
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <Dialog.Window className={usageWindow}>
        <Dialog.Header title={title} />
        {usages.error ? (
          <Dialog.Banner
            variant="warning"
            title={intl.formatMessage(messages.checkFailedBanner)}
          />
        ) : null}
        <Dialog.Body>
          <UsageGrid
            rows={usages.rows}
            loading={usages.loading}
            hasNextPage={usages.hasNextPage}
            loadingMore={usages.loadingMore}
            onLoadMore={usages.loadMore}
            totalCount={usages.totalCount}
            loadedCount={usages.loadedCount}
            onNavigate={close}
          />
        </Dialog.Body>
        <Dialog.Footer>
          <Dialog.Close
            render={
              <Button variant="ghost" size="sm">
                {intl.formatMessage(messages.close)}
              </Button>
            }
          />
        </Dialog.Footer>
      </Dialog.Window>
    </Dialog.Root>
  )
}

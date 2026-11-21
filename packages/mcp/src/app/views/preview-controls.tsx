'use client'

import type { ReactNode } from 'react'

import type { StaticDocument } from '@rblocks/core/cms/static'

import { Badge } from '@rblocks/core/ui/badge'
import { RefreshButton } from '@rblocks/core/ui/refresh-button'
import { FormattedMessage, useIntl } from 'react-intl'

import type { PreviewState } from '../snapshot/use-preview.js'

import { messages } from '../app.lang.js'
import { PreviewSkeleton } from './preview-skeleton.js'
import { Empty, Failed, useProblemText } from './states.js'

export function RefreshControl({ refresh, loading }: PreviewState) {
  const intl = useIntl()
  if (!refresh) return null
  return (
    <RefreshButton
      label={intl.formatMessage(messages.refreshPreview)}
      loading={loading}
      onClick={refresh}
    />
  )
}

export function DeletedBadge({ content }: PreviewState) {
  if (!content?.deleted) return null
  return (
    <Badge variant="destructive" solid>
      <FormattedMessage {...messages.deleted} />
    </Badge>
  )
}

/** What `PreviewBody` shows in place of the page, as the text a capture reports. */
export function usePreviewProblem({ content, error }: PreviewState) {
  const empty = content?.document.root.length === 0
  return useProblemText(error || (empty ? messages.empty : null))
}

export function PreviewBody({
  preview,
  children,
}: {
  preview: PreviewState
  children: (document: StaticDocument) => ReactNode
}) {
  const { content, error, retry } = preview
  if (error) return <Failed message={error} onRetry={retry} />
  if (!content) return <PreviewSkeleton />
  if (content.document.root.length === 0) return <Empty />
  return children(content.document)
}

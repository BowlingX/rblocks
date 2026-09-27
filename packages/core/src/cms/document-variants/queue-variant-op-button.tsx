'use client'

import { useCallback, useState } from 'react'

import type { TypedDocumentNode } from '@apollo/client'
import type { MessageDescriptor } from 'react-intl'

import { FormattedMessage, useIntl } from 'react-intl'

import type {
  DocumentVariantFragment as DocumentVariantData,
  PublishOpKind,
} from '#gql/graphql.js'

import { useQueueVariantOp } from '#cms/publish/use-pending-variant-op.js'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'

interface QueueVariantOpButtonProps<TData> {
  variant: DocumentVariantData
  mutation: TypedDocumentNode<TData, { variantId: string }>
  operation: PublishOpKind
  tone: 'primary' | 'danger'
  label: MessageDescriptor
  queuedLabel: MessageDescriptor
  failedMessage: MessageDescriptor
}

/** Queues a publish operation for the variant and shows once it is pending. */
export function QueueVariantOpButton<TData>({
  variant,
  mutation,
  operation,
  tone,
  label,
  queuedLabel,
  failedMessage,
}: QueueVariantOpButtonProps<TData>) {
  const intl = useIntl()
  const { queue, loading, queued } = useQueueVariantOp(
    mutation,
    variant.rowId,
    operation,
  )
  const [error, setError] = useState<string | null>(null)

  const handleClick = useCallback(async () => {
    setError(null)
    try {
      await queue()
    } catch {
      setError(intl.formatMessage(failedMessage))
    }
  }, [failedMessage, intl, queue])

  return (
    <>
      <Button
        type="button"
        variant={tone}
        size="sm"
        onClick={handleClick}
        disabled={loading || queued}
      >
        {loading ? (
          <FormattedMessage defaultMessage="Queuing…" />
        ) : (
          intl.formatMessage(queued ? queuedLabel : label)
        )}
      </Button>
      {error ? <Alert variant="destructive">{error}</Alert> : null}
    </>
  )
}

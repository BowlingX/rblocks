'use client'

import { useCallback, useState } from 'react'

import { useMutation } from '@apollo/client/react'
import { FormattedMessage, useIntl } from 'react-intl'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'

import { QueueVariantPublishContentMutation } from './operations.js'
import { messages } from './publish-variant-button.lang.js'

interface PublishVariantButtonProps {
  variant: DocumentVariantData
}

export function PublishVariantButton({ variant }: PublishVariantButtonProps) {
  const intl = useIntl()
  const [queuePublish, { loading }] = useMutation(
    QueueVariantPublishContentMutation,
  )
  const [error, setError] = useState<string | null>(null)

  const handleClick = useCallback(async () => {
    setError(null)
    try {
      await queuePublish({
        variables: { variantId: variant.rowId },
        refetchQueries: ['DraftPublish'],
      })
    } catch {
      setError(intl.formatMessage(messages.queuePublishFailed))
    }
  }, [intl, queuePublish, variant.rowId])

  return (
    <>
      <Button
        type="button"
        variant="primary"
        size="sm"
        onClick={handleClick}
        disabled={loading}
      >
        {loading ? (
          <FormattedMessage defaultMessage="Queuing…" />
        ) : (
          <FormattedMessage defaultMessage="Publish variant" />
        )}
      </Button>
      {error ? <Alert variant="destructive">{error}</Alert> : null}
    </>
  )
}

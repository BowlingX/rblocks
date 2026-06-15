'use client'

import { useCallback, useState } from 'react'

import { useMutation } from '@apollo/client/react'
import { FormattedMessage, useIntl } from 'react-intl'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'

import { QueueVariantUnpublishMutation } from './operations.js'
import { messages } from './unpublish-variant-button.lang.js'

interface UnpublishVariantButtonProps {
  variant: DocumentVariantData
}

export function UnpublishVariantButton({
  variant,
}: UnpublishVariantButtonProps) {
  const intl = useIntl()
  const [queueUnpublish, { loading }] = useMutation(
    QueueVariantUnpublishMutation,
  )
  const [error, setError] = useState<string | null>(null)

  const handleClick = useCallback(async () => {
    setError(null)
    try {
      await queueUnpublish({
        variables: { variantId: variant.rowId },
        refetchQueries: ['DraftPublish'],
      })
    } catch {
      setError(intl.formatMessage(messages.queueUnpublishFailed))
    }
  }, [intl, queueUnpublish, variant.rowId])

  return (
    <>
      <Button
        type="button"
        variant="danger"
        size="sm"
        onClick={handleClick}
        disabled={loading}
      >
        {loading ? (
          <FormattedMessage defaultMessage="Queuing…" />
        ) : (
          <FormattedMessage defaultMessage="Unpublish variant" />
        )}
      </Button>
      {error ? <Alert variant="destructive">{error}</Alert> : null}
    </>
  )
}

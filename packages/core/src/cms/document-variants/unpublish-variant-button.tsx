'use client'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { QueueVariantUnpublishMutation } from './operations.js'
import { QueueVariantOpButton } from './queue-variant-op-button.js'
import { messages } from './unpublish-variant-button.lang.js'

interface UnpublishVariantButtonProps {
  variant: DocumentVariantData
}

export function UnpublishVariantButton({
  variant,
}: UnpublishVariantButtonProps) {
  return (
    <QueueVariantOpButton
      variant={variant}
      mutation={QueueVariantUnpublishMutation}
      operation="unpublish"
      tone="danger"
      label={messages.unpublishVariant}
      queuedLabel={messages.unpublishQueued}
      failedMessage={messages.queueUnpublishFailed}
    />
  )
}

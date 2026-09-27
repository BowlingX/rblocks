'use client'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { QueueVariantPublishContentMutation } from './operations.js'
import { messages } from './publish-variant-button.lang.js'
import { QueueVariantOpButton } from './queue-variant-op-button.js'

interface PublishVariantButtonProps {
  variant: DocumentVariantData
}

export function PublishVariantButton({ variant }: PublishVariantButtonProps) {
  return (
    <QueueVariantOpButton
      variant={variant}
      mutation={QueueVariantPublishContentMutation}
      operation="publish_content"
      tone="primary"
      label={messages.publishVariant}
      queuedLabel={messages.publishQueued}
      failedMessage={messages.queuePublishFailed}
    />
  )
}

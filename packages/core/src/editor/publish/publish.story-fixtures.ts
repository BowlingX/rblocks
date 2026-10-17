import type { PublishOp } from '#cms/publish'

import type { TreeDeleteOp } from './publish-op-format.js'

export const op = (overrides: Partial<PublishOp>): PublishOp =>
  ({
    rowId: crypto.randomUUID(),
    tree: 'document',
    operation: 'publish_content',
    targetId: crypto.randomUUID(),
    status: 'pending',
    errorReason: null,
    createdAt: new Date(0).toISOString(),
    createdByUser: {
      __typename: 'UserProfile',
      name: 'Ada Lovelace',
      image: null,
      kind: 'user',
    },
    documentSource: null,
    symbolSource: null,
    __typename: 'PublishOperationPublishContent',
    ...overrides,
  }) as PublishOp

export const deleteOp = () =>
  op({
    operation: 'delete',
    __typename: 'PublishOperationDelete',
    deletedNode: {
      __typename: 'PublishedTree',
      rowId: crypto.randomUUID(),
      nodeType: 'document',
      name: 'Winter Campaign Landing',
      slug: 'winter-campaign',
      slugPath: 'campaigns/winter-campaign',
      documentId: crypto.randomUUID(),
    },
  } as Partial<PublishOp>) as TreeDeleteOp

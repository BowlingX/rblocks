import type {
  HydratedPublishOpFragment,
  HydratePublishQuery,
  PublishOpStatus,
  PublishTreeKind,
} from '#gql/graphql.js'

type Node = NonNullable<
  HydratePublishQuery['publish']
>['publishOperations']['nodes'][number]

/**
 * Construct a typed `HydratePublishQuery` payload from an ops list. Forces
 * each op against the codegen-emitted fragment union — adding a field to
 * `HydratedPublishFragment` (or renaming a column on the schema) widens the
 * input type, so stale mock literals fail at compile time before they fail
 * at runtime.
 */
export function hydratePublishPayload(
  publishId: string,
  ops: HydratedPublishOpFragment[],
  status: NonNullable<HydratePublishQuery['publish']>['status'] = 'applied',
): { data: HydratePublishQuery } {
  return {
    data: {
      __typename: 'Query',
      publish: {
        __typename: 'Publish',
        rowId: publishId,
        status,
        publishOperations: {
          __typename: 'PublishOperationConnection',
          nodes: ops as Node[],
        },
      },
    },
  }
}

export function nullPublishPayload(): { data: HydratePublishQuery } {
  return { data: { __typename: 'Query', publish: null } }
}

interface DocumentSourcePageNode {
  __typename: 'PageNode'
  slugPath?: string | null
}

interface AddOpInput {
  documentSource?: DocumentSourcePageNode | null
  tree?: PublishTreeKind
  status?: PublishOpStatus
}

interface TreeMutationOpInput extends AddOpInput {
  previousSlugPath?: string | null
}

export function addOp(input: AddOpInput = {}): HydratedPublishOpFragment {
  return {
    __typename: 'PublishOperationAdd',
    status: input.status ?? 'applied',
    tree: input.tree ?? 'document',
    documentSource: input.documentSource ?? null,
  }
}

export function moveOp(
  input: TreeMutationOpInput = {},
): HydratedPublishOpFragment {
  return {
    __typename: 'PublishOperationMove',
    status: input.status ?? 'applied',
    tree: input.tree ?? 'document',
    documentSource: input.documentSource ?? null,
    previousSlugPath: input.previousSlugPath ?? null,
  }
}

export function renameSlugOp(
  input: TreeMutationOpInput = {},
): HydratedPublishOpFragment {
  return {
    __typename: 'PublishOperationRenameSlug',
    status: input.status ?? 'applied',
    tree: input.tree ?? 'document',
    documentSource: input.documentSource ?? null,
    previousSlugPath: input.previousSlugPath ?? null,
  }
}

export function updateMetadataOp(
  input: TreeMutationOpInput = {},
): HydratedPublishOpFragment {
  return {
    __typename: 'PublishOperationUpdateMetadata',
    status: input.status ?? 'applied',
    tree: input.tree ?? 'document',
    documentSource: input.documentSource ?? null,
    previousSlugPath: input.previousSlugPath ?? null,
  }
}

interface DeleteOpInput {
  status?: PublishOpStatus
  tree?: PublishTreeKind
  deletedNode?: { slugPath?: string | null } | null
}

export function deleteOp(input: DeleteOpInput = {}): HydratedPublishOpFragment {
  const node = input.deletedNode
  return {
    __typename: 'PublishOperationDelete',
    status: input.status ?? 'applied',
    tree: input.tree ?? 'document',
    deletedNode: node
      ? { __typename: 'PublishedTree', slugPath: node.slugPath ?? null }
      : null,
  }
}

interface VariantOpInput {
  variantId: string
  documentId: string
  /** Page case: slug paths the embedding document_tree nodes resolve to. */
  slugPaths?: (string | null)[]
  /**
   * Tree discriminator. `'symbol'` flips the hydrator to emit an
   * `affectedSymbolIds` entry; `'document'` (default) walks `documentTrees`
   * for slugs.
   */
  tree?: PublishTreeKind
  status?: PublishOpStatus
}

function variantOpDocument(input: VariantOpInput) {
  return {
    __typename: 'Document' as const,
    rowId: input.documentId,
    documentTrees: {
      __typename: 'DocumentTreeConnection' as const,
      nodes: (input.slugPaths ?? []).map((slugPath) => ({
        __typename: 'PageNode' as const,
        slugPath,
      })),
    },
  }
}

export function publishContentOp(
  input: VariantOpInput,
): HydratedPublishOpFragment {
  return {
    __typename: 'PublishOperationPublishContent',
    status: input.status ?? 'applied',
    tree: input.tree ?? 'document',
    variant: {
      __typename: 'DocumentVariant',
      rowId: input.variantId,
      document: variantOpDocument(input),
    },
  }
}

export function unpublishOp(input: VariantOpInput): HydratedPublishOpFragment {
  return {
    __typename: 'PublishOperationUnpublish',
    status: input.status ?? 'applied',
    tree: input.tree ?? 'document',
    variant: {
      __typename: 'DocumentVariant',
      rowId: input.variantId,
      document: variantOpDocument(input),
    },
  }
}

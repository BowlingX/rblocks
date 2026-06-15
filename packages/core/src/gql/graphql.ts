/* eslint-disable */
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
export type Maybe<T> = T | null;
export type InputMaybe<T> = T | null | undefined;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  /** Binary data encoded using Base64 */
  Base64EncodedBinary: { input: string; output: string; }
  /** A location in a connection that can be used for resuming pagination. */
  Cursor: { input: string; output: string; }
  /**
   * A point in time as described by the [ISO
   * 8601](https://en.wikipedia.org/wiki/ISO_8601) and, if it has a timezone, [RFC
   * 3339](https://datatracker.ietf.org/doc/html/rfc3339) standards. Input values
   * that do not conform to both ISO 8601 and RFC 3339 may be coerced, which may lead
   * to unexpected results.
   */
  Datetime: { input: string; output: string; }
  /** Represents JSON values as specified by [ECMA-404](http://www.ecma-international.org/publications/files/ECMA-ST/ECMA-404.pdf). */
  JSON: { input: unknown; output: unknown; }
  /** Represents an `ltree` hierarchical label tree as outlined in https://www.postgresql.org/docs/current/ltree.html */
  LTree: { input: string; output: string; }
  /** A universally unique identifier as defined by [RFC 4122](https://tools.ietf.org/html/rfc4122). */
  UUID: { input: string; output: string; }
};

/** All input for the `addSymbolNode` mutation. */
export type AddSymbolNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>;
  pName?: InputMaybe<Scalars['String']['input']>;
  pNodeType?: InputMaybe<SymbolTreeNodeType>;
  pOrderIndex?: InputMaybe<Scalars['String']['input']>;
  pParentId?: InputMaybe<Scalars['UUID']['input']>;
  pSlug?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `addSymbolNode` mutation. */
export type AddSymbolNodePayload = {
  __typename?: 'AddSymbolNodePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<SymbolTree>;
  /** An edge for our `SymbolTree`. May be used by Relay 1. */
  symbolTreeEdge?: Maybe<SymbolTreeEdge>;
};


/** The output of our `addSymbolNode` mutation. */
export type AddSymbolNodePayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>;
};

/** All input for the `addTemplateNode` mutation. */
export type AddTemplateNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>;
  pName?: InputMaybe<Scalars['String']['input']>;
  pNodeType?: InputMaybe<TemplateTreeNodeType>;
  pOrderIndex?: InputMaybe<Scalars['String']['input']>;
  pParentId?: InputMaybe<Scalars['UUID']['input']>;
  pSlug?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `addTemplateNode` mutation. */
export type AddTemplateNodePayload = {
  __typename?: 'AddTemplateNodePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<TemplateTree>;
  /** An edge for our `TemplateTree`. May be used by Relay 1. */
  templateTreeEdge?: Maybe<TemplateTreeEdge>;
};


/** The output of our `addTemplateNode` mutation. */
export type AddTemplateNodePayloadTemplateTreeEdgeArgs = {
  orderBy?: Array<TemplateTreeOrderBy>;
};

/** All input for the `addTreeNode` mutation. */
export type AddTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>;
  pName?: InputMaybe<Scalars['String']['input']>;
  pNodeType?: InputMaybe<DocumentTreeNodeType>;
  pOrderIndex?: InputMaybe<Scalars['String']['input']>;
  pParentId?: InputMaybe<Scalars['UUID']['input']>;
  pSlug?: InputMaybe<Scalars['String']['input']>;
  pType?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `addTreeNode` mutation. */
export type AddTreeNodePayload = {
  __typename?: 'AddTreeNodePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `DocumentTree`. May be used by Relay 1. */
  documentTreeEdge?: Maybe<DocumentTreeEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<DocumentTree>;
};


/** The output of our `addTreeNode` mutation. */
export type AddTreeNodePayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>;
};

export type AuditAction =
  | 'PUBLISH_APPLIED'
  | 'PUBLISH_CANCELLED'
  | 'PUBLISH_FAILED'
  | 'TEMPLATE_CREATED'
  | 'TEMPLATE_DELETED'
  | 'TEMPLATE_MOVED'
  | 'TEMPLATE_UPDATED';

/**
 * Per-document content + metadata diff captured at publish-apply time.
 * The before-fields hold the previously-published values (null on a
 * doc's first publish); the after-fields are what went live.
 */
export type AuditContentDiff = {
  __typename?: 'AuditContentDiff';
  after?: Maybe<Scalars['JSON']['output']>;
  afterMetadata?: Maybe<Scalars['JSON']['output']>;
  before?: Maybe<Scalars['JSON']['output']>;
  beforeMetadata?: Maybe<Scalars['JSON']['output']>;
  documentId: Scalars['UUID']['output'];
};

export type AuditEntityType =
  | 'publish'
  | 'template';

/** Audit trail for content management operations. Append-only; rows are written only by app_private.write_publish_audit (SECURITY DEFINER). Documents/symbols are audited at publish-apply time via the `publish` entity type. Templates are audited on direct edits. */
export type AuditLog = {
  /** The action that was performed. */
  action: AuditAction;
  createdAt: Scalars['Datetime']['output'];
  /** For publish-entity rows: the publish.id. For template rows: the template_tree.id. */
  entityId: Scalars['UUID']['output'];
  /** The type of entity that was affected. */
  entityType: AuditEntityType;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  rowId: Scalars['UUID']['output'];
  /** The user who performed the action. Null for system actions. */
  userId?: Maybe<Scalars['String']['output']>;
};

/**
 * A condition to be used against `AuditLog` object types. All fields are tested
 * for equality and combined with a logical ‘and.’
 */
export type AuditLogCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `entityId` field. */
  entityId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `entityType` field. */
  entityType?: InputMaybe<AuditEntityType>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `userId` field. */
  userId?: InputMaybe<Scalars['String']['input']>;
};

/** A connection to a list of `AuditLog` values. */
export type AuditLogConnection = {
  __typename?: 'AuditLogConnection';
  /** A list of edges which contains the `AuditLog` and cursor to aid in pagination. */
  edges: Array<Maybe<AuditLogEdge>>;
  /** A list of `AuditLog` objects. */
  nodes: Array<Maybe<AuditLog>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `AuditLog` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `AuditLog` edge in the connection. */
export type AuditLogEdge = {
  __typename?: 'AuditLogEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `AuditLog` at the end of the edge. */
  node?: Maybe<AuditLog>;
};

/** Methods to use when ordering `AuditLog`. */
export type AuditLogOrderBy =
  | 'CREATED_AT_ASC'
  | 'CREATED_AT_DESC'
  | 'ENTITY_ID_ASC'
  | 'ENTITY_ID_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'USER_ID_ASC'
  | 'USER_ID_DESC';

/** One row per applied publish. Summarises which docs were affected, who contributed, and a diff for content publishes. */
export type AuditPublishDetail = AuditLog & Node & {
  __typename?: 'AuditPublishDetail';
  /** The action that was performed. */
  action: AuditAction;
  affectedDocs: Array<Maybe<Scalars['UUID']['output']>>;
  appliedCount: Scalars['Int']['output'];
  /** Snapshot of `publish.comment` at audit-write time. Denormalised here (rather than joined on `publish_id`) so the audit row survives deletion of the publish. */
  comment?: Maybe<Scalars['String']['output']>;
  /** Per-document content + metadata diffs that landed in this publish. */
  contentDiffsList: Array<AuditContentDiff>;
  /** All editors who appended at least one op to this publish (preserved across dedup overrides). Denormalised from `publish.contributors` so the audit row survives deletion of the publish. */
  contributors: Array<Maybe<Scalars['String']['output']>>;
  createdAt: Scalars['Datetime']['output'];
  /** For publish-entity rows: the publish.id. For template rows: the template_tree.id. */
  entityId: Scalars['UUID']['output'];
  /** The type of entity that was affected. */
  entityType: AuditEntityType;
  failedCount: Scalars['Int']['output'];
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  opCount: Scalars['Int']['output'];
  publishId?: Maybe<Scalars['UUID']['output']>;
  rowId: Scalars['UUID']['output'];
  skippedCount: Scalars['Int']['output'];
  /** Per-op breakdown of tree changes that landed in this publish. */
  treeChangesDetail?: Maybe<AuditTreeChanges>;
  /** The user who performed the action. Null for system actions. */
  userId?: Maybe<Scalars['String']['output']>;
};

/**
 * A condition to be used against `AuditPublishDetail` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type AuditPublishDetailCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `entityId` field. */
  entityId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `entityType` field. */
  entityType?: InputMaybe<AuditEntityType>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `userId` field. */
  userId?: InputMaybe<Scalars['String']['input']>;
};

/** A connection to a list of `AuditPublishDetail` values. */
export type AuditPublishDetailConnection = {
  __typename?: 'AuditPublishDetailConnection';
  /** A list of edges which contains the `AuditPublishDetail` and cursor to aid in pagination. */
  edges: Array<Maybe<AuditPublishDetailEdge>>;
  /** A list of `AuditPublishDetail` objects. */
  nodes: Array<Maybe<AuditPublishDetail>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `AuditPublishDetail` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `AuditPublishDetail` edge in the connection. */
export type AuditPublishDetailEdge = {
  __typename?: 'AuditPublishDetailEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `AuditPublishDetail` at the end of the edge. */
  node?: Maybe<AuditPublishDetail>;
};

/** Methods to use when ordering `AuditPublishDetail`. */
export type AuditPublishDetailOrderBy =
  | 'CREATED_AT_ASC'
  | 'CREATED_AT_DESC'
  | 'ENTITY_ID_ASC'
  | 'ENTITY_ID_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'USER_ID_ASC'
  | 'USER_ID_DESC';

/** Detail data for template direct-edit audit entries. */
export type AuditTemplateDetail = AuditLog & Node & {
  __typename?: 'AuditTemplateDetail';
  /** The action that was performed. */
  action: AuditAction;
  createdAt: Scalars['Datetime']['output'];
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** For publish-entity rows: the publish.id. For template rows: the template_tree.id. */
  entityId: Scalars['UUID']['output'];
  /** The type of entity that was affected. */
  entityType: AuditEntityType;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  name?: Maybe<Scalars['String']['output']>;
  nodeType?: Maybe<Scalars['String']['output']>;
  oldParentId?: Maybe<Scalars['UUID']['output']>;
  oldSlug?: Maybe<Scalars['String']['output']>;
  oldSlugPath?: Maybe<Scalars['String']['output']>;
  parentId?: Maybe<Scalars['UUID']['output']>;
  rowId: Scalars['UUID']['output'];
  slug?: Maybe<Scalars['String']['output']>;
  slugPath?: Maybe<Scalars['String']['output']>;
  /** The user who performed the action. Null for system actions. */
  userId?: Maybe<Scalars['String']['output']>;
};

/**
 * A condition to be used against `AuditTemplateDetail` object types. All fields
 * are tested for equality and combined with a logical ‘and.’
 */
export type AuditTemplateDetailCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `entityId` field. */
  entityId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `entityType` field. */
  entityType?: InputMaybe<AuditEntityType>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `userId` field. */
  userId?: InputMaybe<Scalars['String']['input']>;
};

/** A connection to a list of `AuditTemplateDetail` values. */
export type AuditTemplateDetailConnection = {
  __typename?: 'AuditTemplateDetailConnection';
  /** A list of edges which contains the `AuditTemplateDetail` and cursor to aid in pagination. */
  edges: Array<Maybe<AuditTemplateDetailEdge>>;
  /** A list of `AuditTemplateDetail` objects. */
  nodes: Array<Maybe<AuditTemplateDetail>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `AuditTemplateDetail` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `AuditTemplateDetail` edge in the connection. */
export type AuditTemplateDetailEdge = {
  __typename?: 'AuditTemplateDetailEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `AuditTemplateDetail` at the end of the edge. */
  node?: Maybe<AuditTemplateDetail>;
};

/** Methods to use when ordering `AuditTemplateDetail`. */
export type AuditTemplateDetailOrderBy =
  | 'CREATED_AT_ASC'
  | 'CREATED_AT_DESC'
  | 'ENTITY_ID_ASC'
  | 'ENTITY_ID_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'USER_ID_ASC'
  | 'USER_ID_DESC';

/** A single tree-shape change captured in a publish (rename, move, etc). */
export type AuditTreeChange = {
  __typename?: 'AuditTreeChange';
  newSlug?: Maybe<Scalars['String']['output']>;
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
};

/** Per-op breakdown of tree changes that landed in a publish. */
export type AuditTreeChanges = {
  __typename?: 'AuditTreeChanges';
  add: Array<AuditTreeChange>;
  delete: Array<AuditTreeChange>;
  move: Array<AuditTreeChange>;
  renameSlug: Array<AuditTreeChange>;
  updateMetadata: Array<AuditTreeChange>;
};

/** All input for the `cancelPublish` mutation. */
export type CancelPublishInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pPublishId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `cancelPublish` mutation. */
export type CancelPublishPayload = {
  __typename?: 'CancelPublishPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `Publish`. May be used by Relay 1. */
  publishEdge?: Maybe<PublishEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Publish>;
};


/** The output of our `cancelPublish` mutation. */
export type CancelPublishPayloadPublishEdgeArgs = {
  orderBy?: Array<PublishOrderBy>;
};

/** All input for the create `Document` mutation. */
export type CreateDocumentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  /** The `Document` to be created by this mutation. */
  document: DocumentInput;
};

/** The output of our create `Document` mutation. */
export type CreateDocumentPayload = {
  __typename?: 'CreateDocumentPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** The `Document` that was created by this mutation. */
  document?: Maybe<Document>;
  /** An edge for our `Document`. May be used by Relay 1. */
  documentEdge?: Maybe<DocumentEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
};


/** The output of our create `Document` mutation. */
export type CreateDocumentPayloadDocumentEdgeArgs = {
  orderBy?: Array<DocumentOrderBy>;
};

/** All input for the `createDocumentVariant` mutation. */
export type CreateDocumentVariantInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pDisplayName?: InputMaybe<Scalars['String']['input']>;
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>;
  pEndAt?: InputMaybe<Scalars['Datetime']['input']>;
  pOrderIndex?: InputMaybe<Scalars['String']['input']>;
  pStartAt?: InputMaybe<Scalars['Datetime']['input']>;
  pVariantId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `createDocumentVariant` mutation. */
export type CreateDocumentVariantPayload = {
  __typename?: 'CreateDocumentVariantPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `DocumentVariant`. May be used by Relay 1. */
  documentVariantEdge?: Maybe<DocumentVariantEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<DocumentVariant>;
};


/** The output of our `createDocumentVariant` mutation. */
export type CreateDocumentVariantPayloadDocumentVariantEdgeArgs = {
  orderBy?: Array<DocumentVariantOrderBy>;
};

/** All input for the `createDocumentWithContent` mutation. */
export type CreateDocumentWithContentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pData?: InputMaybe<Scalars['Base64EncodedBinary']['input']>;
  pRowId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `createDocumentWithContent` mutation. */
export type CreateDocumentWithContentPayload = {
  __typename?: 'CreateDocumentWithContentPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `DocumentVariant`. May be used by Relay 1. */
  documentVariantEdge?: Maybe<DocumentVariantEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<DocumentVariant>;
};


/** The output of our `createDocumentWithContent` mutation. */
export type CreateDocumentWithContentPayloadDocumentVariantEdgeArgs = {
  orderBy?: Array<DocumentVariantOrderBy>;
};

/** All input for the `createSymbolWithDocument` mutation. */
export type CreateSymbolWithDocumentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pData?: InputMaybe<Scalars['Base64EncodedBinary']['input']>;
  pName?: InputMaybe<Scalars['String']['input']>;
  pParentId?: InputMaybe<Scalars['UUID']['input']>;
  pSlug?: InputMaybe<Scalars['String']['input']>;
  pSymbolId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `createSymbolWithDocument` mutation. */
export type CreateSymbolWithDocumentPayload = {
  __typename?: 'CreateSymbolWithDocumentPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<SymbolTree>;
  /** An edge for our `SymbolTree`. May be used by Relay 1. */
  symbolTreeEdge?: Maybe<SymbolTreeEdge>;
};


/** The output of our `createSymbolWithDocument` mutation. */
export type CreateSymbolWithDocumentPayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>;
};

/** All input for the `currentDraftPublish` mutation. */
export type CurrentDraftPublishInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `currentDraftPublish` mutation. */
export type CurrentDraftPublishPayload = {
  __typename?: 'CurrentDraftPublishPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `Publish`. May be used by Relay 1. */
  publishEdge?: Maybe<PublishEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Publish>;
};


/** The output of our `currentDraftPublish` mutation. */
export type CurrentDraftPublishPayloadPublishEdgeArgs = {
  orderBy?: Array<PublishOrderBy>;
};

/** All input for the `deleteDocumentById` mutation. */
export type DeleteDocumentByIdInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  /** The globally unique `ID` which will identify a single `Document` to be deleted. */
  id: Scalars['ID']['input'];
};

/** All input for the `deleteDocument` mutation. */
export type DeleteDocumentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  rowId: Scalars['UUID']['input'];
};

/** The output of our delete `Document` mutation. */
export type DeleteDocumentPayload = {
  __typename?: 'DeleteDocumentPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  deletedDocumentId?: Maybe<Scalars['ID']['output']>;
  /** The `Document` that was deleted by this mutation. */
  document?: Maybe<Document>;
  /** An edge for our `Document`. May be used by Relay 1. */
  documentEdge?: Maybe<DocumentEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
};


/** The output of our delete `Document` mutation. */
export type DeleteDocumentPayloadDocumentEdgeArgs = {
  orderBy?: Array<DocumentOrderBy>;
};

/** All input for the `deleteDocumentVariant` mutation. */
export type DeleteDocumentVariantInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pVariantId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `deleteDocumentVariant` mutation. */
export type DeleteDocumentVariantPayload = {
  __typename?: 'DeleteDocumentVariantPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
};

/** All input for the `deleteSymbolNode` mutation. */
export type DeleteSymbolNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `deleteSymbolNode` mutation. */
export type DeleteSymbolNodePayload = {
  __typename?: 'DeleteSymbolNodePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Scalars['UUID']['output']>;
};

/** All input for the `deleteTemplateNode` mutation. */
export type DeleteTemplateNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `deleteTemplateNode` mutation. */
export type DeleteTemplateNodePayload = {
  __typename?: 'DeleteTemplateNodePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Scalars['UUID']['output']>;
};

/** All input for the `deleteTreeNode` mutation. */
export type DeleteTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `deleteTreeNode` mutation. */
export type DeleteTreeNodePayload = {
  __typename?: 'DeleteTreeNodePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Scalars['UUID']['output']>;
};

/** A page or symbol's identity row. All content lives in `document_variant` rows (every document has at least one). Tree rows (document_tree / symbol_tree) reference this row. */
export type Document = Node & {
  __typename?: 'Document';
  createdAt: Scalars['Datetime']['output'];
  /** Reads and enables pagination through a set of `DocumentPublishHistory`. */
  documentPublishHistories: DocumentPublishHistoryConnection;
  /** Reads and enables pagination through a set of `DocumentTree`. */
  documentTrees: DocumentTreeConnection;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Reads and enables pagination through a set of `PublishedTree`. */
  publishedTrees: PublishedTreeConnection;
  rowId: Scalars['UUID']['output'];
  /** Reads and enables pagination through a set of `SymbolTree`. */
  symbolTrees: SymbolTreeConnection;
  /** Reads and enables pagination through a set of `TemplateTree`. */
  templateTrees: TemplateTreeConnection;
  updatedAt: Scalars['Datetime']['output'];
};


/** A page or symbol's identity row. All content lives in `document_variant` rows (every document has at least one). Tree rows (document_tree / symbol_tree) reference this row. */
export type DocumentDocumentPublishHistoriesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<DocumentPublishHistoryCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<DocumentPublishHistoryOrderBy>>;
};


/** A page or symbol's identity row. All content lives in `document_variant` rows (every document has at least one). Tree rows (document_tree / symbol_tree) reference this row. */
export type DocumentDocumentTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<DocumentTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<DocumentTreeOrderBy>>;
};


/** A page or symbol's identity row. All content lives in `document_variant` rows (every document has at least one). Tree rows (document_tree / symbol_tree) reference this row. */
export type DocumentPublishedTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<PublishedTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<PublishedTreeOrderBy>>;
};


/** A page or symbol's identity row. All content lives in `document_variant` rows (every document has at least one). Tree rows (document_tree / symbol_tree) reference this row. */
export type DocumentSymbolTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<SymbolTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<SymbolTreeOrderBy>>;
};


/** A page or symbol's identity row. All content lives in `document_variant` rows (every document has at least one). Tree rows (document_tree / symbol_tree) reference this row. */
export type DocumentTemplateTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<TemplateTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<TemplateTreeOrderBy>>;
};

/**
 * A condition to be used against `Document` object types. All fields are tested
 * for equality and combined with a logical ‘and.’
 */
export type DocumentCondition = {
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
};

/** A connection to a list of `Document` values. */
export type DocumentConnection = {
  __typename?: 'DocumentConnection';
  /** A list of edges which contains the `Document` and cursor to aid in pagination. */
  edges: Array<Maybe<DocumentEdge>>;
  /** A list of `Document` objects. */
  nodes: Array<Maybe<Document>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `Document` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `Document` edge in the connection. */
export type DocumentEdge = {
  __typename?: 'DocumentEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `Document` at the end of the edge. */
  node?: Maybe<Document>;
};

/** A hierarchical page tree for organizing the site structure. */
export type DocumentFolder = DocumentTree & Node & {
  __typename?: 'DocumentFolder';
  /** The variant for this page at a given moment. With `variantId`, returns that variant if it belongs to the page, else the baseline. Without it, returns the published variant whose window contains `at`. Null for folder rows or when nothing matches. */
  activeVariant?: Maybe<DocumentVariant>;
  /** Reads and enables pagination through a set of `DocumentTree`. */
  childDocumentTrees: DocumentTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The active variant for this page right now, falling back to the baseline if nothing is currently published. Null for folder rows. */
  defaultVariant?: Maybe<DocumentVariant>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the document. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `document`. Folders are URL-transparent grouping nodes; documents carry a `document_id` and a `slug_path`. */
  nodeType: DocumentTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `DocumentTree` that is related to this `DocumentTree`. */
  parent?: Maybe<DocumentTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings (e.g. `about-us`, `landing.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug?: Maybe<Scalars['String']['output']>;
  /** Materialized slug path for URL resolution (e.g. `products/about-us`). URL-form text — `/`-separated, matches what the public renderer receives in `params.catchAll`. Null for folder nodes — folders are URL-transparent and never contribute to a descendant's slug path. Managed automatically by tree operations. */
  slugPath?: Maybe<Scalars['String']['output']>;
  /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
  sortPath: Scalars['String']['output'];
  /** Document type identifier from the workspace document-type registry. Null for folder nodes and when no registry is configured. */
  type?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
};


/** A hierarchical page tree for organizing the site structure. */
export type DocumentFolderActiveVariantArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** A hierarchical page tree for organizing the site structure. */
export type DocumentFolderChildDocumentTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<DocumentTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<DocumentTreeOrderBy>>;
};

/** An input for mutations affecting `Document` */
export type DocumentInput = {
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  rowId?: InputMaybe<Scalars['UUID']['input']>;
};

/** Methods to use when ordering `Document`. */
export type DocumentOrderBy =
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC';

/** Represents an update to a `Document`. Fields that are set will be updated. */
export type DocumentPatch = {
  updatedAt?: InputMaybe<Scalars['Datetime']['input']>;
};

/** History of publish operations for documents. Stores the published content/metadata snapshot per publish plus an optional GC-compacted Yjs binary snapshot for editor-state rollback. */
export type DocumentPublishHistory = Node & {
  __typename?: 'DocumentPublishHistory';
  action: PublishHistoryAction;
  /** The static content (root tree + props) that was published in this entry. */
  content?: Maybe<Scalars['JSON']['output']>;
  createdAt: Scalars['Datetime']['output'];
  /** GC-compacted Yjs binary snapshot of the document at publish time. Use to restore the editor to this exact state. Null for unpublish entries (no live state to capture). */
  data?: Maybe<Scalars['Base64EncodedBinary']['output']>;
  /** Reads a single `Document` that is related to this `DocumentPublishHistory`. */
  document?: Maybe<Document>;
  documentId: Scalars['UUID']['output'];
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Snapshot of the Yjs `meta` map (name, type, custom fields) at the moment of publish. */
  metadata?: Maybe<Scalars['JSON']['output']>;
  /** The publish (if any) that produced this history row. Null for unpublish entries. */
  publishId?: Maybe<Scalars['UUID']['output']>;
  publishedBy: Scalars['String']['output'];
  rowId: Scalars['UUID']['output'];
  /** Reads a single `DocumentVariant` that is related to this `DocumentPublishHistory`. */
  variant?: Maybe<DocumentVariant>;
  /** The specific variant this history entry covers. Nullable for unpublish rows that don't target a specific variant. */
  variantId?: Maybe<Scalars['UUID']['output']>;
};

/**
 * A condition to be used against `DocumentPublishHistory` object types. All fields
 * are tested for equality and combined with a logical ‘and.’
 */
export type DocumentPublishHistoryCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `documentId` field. */
  documentId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
};

/** A connection to a list of `DocumentPublishHistory` values. */
export type DocumentPublishHistoryConnection = {
  __typename?: 'DocumentPublishHistoryConnection';
  /** A list of edges which contains the `DocumentPublishHistory` and cursor to aid in pagination. */
  edges: Array<Maybe<DocumentPublishHistoryEdge>>;
  /** A list of `DocumentPublishHistory` objects. */
  nodes: Array<Maybe<DocumentPublishHistory>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `DocumentPublishHistory` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `DocumentPublishHistory` edge in the connection. */
export type DocumentPublishHistoryEdge = {
  __typename?: 'DocumentPublishHistoryEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `DocumentPublishHistory` at the end of the edge. */
  node?: Maybe<DocumentPublishHistory>;
};

/** Methods to use when ordering `DocumentPublishHistory`. */
export type DocumentPublishHistoryOrderBy =
  | 'CREATED_AT_ASC'
  | 'CREATED_AT_DESC'
  | 'DOCUMENT_ID_ASC'
  | 'DOCUMENT_ID_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC';

export type DocumentStatus =
  | 'changed'
  | 'draft'
  | 'published';

/** A hierarchical page tree for organizing the site structure. */
export type DocumentTree = {
  /** Reads and enables pagination through a set of `DocumentTree`. */
  childDocumentTrees: DocumentTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the document. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `document`. Folders are URL-transparent grouping nodes; documents carry a `document_id` and a `slug_path`. */
  nodeType: DocumentTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `DocumentTree` that is related to this `DocumentTree`. */
  parent?: Maybe<DocumentTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings (e.g. `about-us`, `landing.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug?: Maybe<Scalars['String']['output']>;
  /** Materialized slug path for URL resolution (e.g. `products/about-us`). URL-form text — `/`-separated, matches what the public renderer receives in `params.catchAll`. Null for folder nodes — folders are URL-transparent and never contribute to a descendant's slug path. Managed automatically by tree operations. */
  slugPath?: Maybe<Scalars['String']['output']>;
  /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
  sortPath: Scalars['String']['output'];
  /** Document type identifier from the workspace document-type registry. Null for folder nodes and when no registry is configured. */
  type?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
};


/** A hierarchical page tree for organizing the site structure. */
export type DocumentTreeChildDocumentTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};

export type DocumentTreeChangedPayload = {
  __typename?: 'DocumentTreeChangedPayload';
  event: Scalars['String']['output'];
  id?: Maybe<Scalars['UUID']['output']>;
  row?: Maybe<DocumentTree>;
};

/**
 * A condition to be used against `DocumentTree` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type DocumentTreeCondition = {
  /** Checks for equality with the object’s `orderIndex` field. */
  orderIndex?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `parentId` field. */
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `path` field. */
  path?: InputMaybe<Scalars['LTree']['input']>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `sortPath` field. */
  sortPath?: InputMaybe<Scalars['String']['input']>;
};

/** A connection to a list of `DocumentTree` values. */
export type DocumentTreeConnection = {
  __typename?: 'DocumentTreeConnection';
  /** A list of edges which contains the `DocumentTree` and cursor to aid in pagination. */
  edges: Array<Maybe<DocumentTreeEdge>>;
  /** A list of `DocumentTree` objects. */
  nodes: Array<Maybe<DocumentTree>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `DocumentTree` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `DocumentTree` edge in the connection. */
export type DocumentTreeEdge = {
  __typename?: 'DocumentTreeEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `DocumentTree` at the end of the edge. */
  node?: Maybe<DocumentTree>;
};

export type DocumentTreeNodeType =
  | 'document'
  | 'folder';

/** Methods to use when ordering `DocumentTree`. */
export type DocumentTreeOrderBy =
  | 'NATURAL'
  | 'ORDER_INDEX_ASC'
  | 'ORDER_INDEX_DESC'
  | 'PARENT_ID_ASC'
  | 'PARENT_ID_DESC'
  | 'PATH_ASC'
  | 'PATH_DESC'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'SORT_PATH_ASC'
  | 'SORT_PATH_DESC';

/** A scheduled (time-windowed) variant of a document. Every document has at least one variant; the "baseline" is the one with the lowest order_index. */
export type DocumentVariant = Node & {
  __typename?: 'DocumentVariant';
  createdAt: Scalars['Datetime']['output'];
  displayName: Scalars['String']['output'];
  /** Reads a single `Document` that is related to this `DocumentVariant`. */
  document?: Maybe<Document>;
  documentId: Scalars['UUID']['output'];
  endAt?: Maybe<Scalars['Datetime']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Fractional index string (generated client-side with `fractional-indexing`) — sibling ordering, mirrors the document_tree pattern. Higher key = higher priority at resolution time. The lowest-order_index row is treated as the "baseline" by code that needs a deterministic single variant per document. */
  orderIndex: Scalars['String']['output'];
  publishedAt?: Maybe<Scalars['Datetime']['output']>;
  publishedBy?: Maybe<Scalars['String']['output']>;
  publishedData?: Maybe<Scalars['JSON']['output']>;
  publishedMetadata?: Maybe<Scalars['JSON']['output']>;
  /** Symbols this variant's PUBLISHED content references. Frozen at publish time by apply_publish_content from current_symbol_refs. Per-variant — superseded the legacy app_public.document_link table. */
  publishedSymbolRefs: Array<Maybe<Scalars['UUID']['output']>>;
  rowId: Scalars['UUID']['output'];
  startAt?: Maybe<Scalars['Datetime']['output']>;
  status: DocumentStatus;
  updatedAt: Scalars['Datetime']['output'];
};

export type DocumentVariantChangedPayload = {
  __typename?: 'DocumentVariantChangedPayload';
  event: Scalars['String']['output'];
  id?: Maybe<Scalars['UUID']['output']>;
  variant?: Maybe<DocumentVariant>;
};

/**
 * A condition to be used against `DocumentVariant` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type DocumentVariantCondition = {
  /** Checks for equality with the object’s `documentId` field. */
  documentId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
};

/** A connection to a list of `DocumentVariant` values. */
export type DocumentVariantConnection = {
  __typename?: 'DocumentVariantConnection';
  /** A list of edges which contains the `DocumentVariant` and cursor to aid in pagination. */
  edges: Array<Maybe<DocumentVariantEdge>>;
  /** A list of `DocumentVariant` objects. */
  nodes: Array<Maybe<DocumentVariant>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `DocumentVariant` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `DocumentVariant` edge in the connection. */
export type DocumentVariantEdge = {
  __typename?: 'DocumentVariantEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `DocumentVariant` at the end of the edge. */
  node?: Maybe<DocumentVariant>;
};

/** Methods to use when ordering `DocumentVariant`. */
export type DocumentVariantOrderBy =
  | 'DOCUMENT_ID_ASC'
  | 'DOCUMENT_ID_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC';

/** All input for the `moveSymbolNode` mutation. */
export type MoveSymbolNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewOrderIndex?: InputMaybe<Scalars['String']['input']>;
  pNewParentId?: InputMaybe<Scalars['UUID']['input']>;
  pNodeId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `moveSymbolNode` mutation. */
export type MoveSymbolNodePayload = {
  __typename?: 'MoveSymbolNodePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<SymbolTree>;
  /** An edge for our `SymbolTree`. May be used by Relay 1. */
  symbolTreeEdge?: Maybe<SymbolTreeEdge>;
};


/** The output of our `moveSymbolNode` mutation. */
export type MoveSymbolNodePayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>;
};

/** All input for the `moveTemplateNode` mutation. */
export type MoveTemplateNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewOrderIndex?: InputMaybe<Scalars['String']['input']>;
  pNewParentId?: InputMaybe<Scalars['UUID']['input']>;
  pNodeId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `moveTemplateNode` mutation. */
export type MoveTemplateNodePayload = {
  __typename?: 'MoveTemplateNodePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<TemplateTree>;
  /** An edge for our `TemplateTree`. May be used by Relay 1. */
  templateTreeEdge?: Maybe<TemplateTreeEdge>;
};


/** The output of our `moveTemplateNode` mutation. */
export type MoveTemplateNodePayloadTemplateTreeEdgeArgs = {
  orderBy?: Array<TemplateTreeOrderBy>;
};

/** All input for the `moveTreeNode` mutation. */
export type MoveTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewOrderIndex?: InputMaybe<Scalars['String']['input']>;
  pNewParentId?: InputMaybe<Scalars['UUID']['input']>;
  pNodeId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `moveTreeNode` mutation. */
export type MoveTreeNodePayload = {
  __typename?: 'MoveTreeNodePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `DocumentTree`. May be used by Relay 1. */
  documentTreeEdge?: Maybe<DocumentTreeEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<DocumentTree>;
};


/** The output of our `moveTreeNode` mutation. */
export type MoveTreeNodePayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>;
};

/** The root mutation type which contains root level fields which mutate data. */
export type Mutation = {
  __typename?: 'Mutation';
  /** Creates a new symbol tree node (folder or symbol) under the given parent. */
  addSymbolNode?: Maybe<AddSymbolNodePayload>;
  /** Creates a new template tree node (folder or template) under the given parent. */
  addTemplateNode?: Maybe<AddTemplateNodePayload>;
  /** Creates a new tree node under the given parent. Pass `null` as parent to create a root-level node. `p_node_type` must be `document` (default) or `folder`. Folders are URL-transparent and do not contribute to descendant `slugPath`s. */
  addTreeNode?: Maybe<AddTreeNodePayload>;
  /** Cancels a failed publish. Ops are kept for audit but never applied. Drafts cannot be cancelled — they accumulate until submitted. */
  cancelPublish?: Maybe<CancelPublishPayload>;
  /** Creates a single `Document`. */
  createDocument?: Maybe<CreateDocumentPayload>;
  /** Creates a new variant of a document, seeded with the baseline variant's Yjs binary. Pass `p_variant_id` to pre-allocate the rowId client-side (used by optimistic-UI flows). */
  createDocumentVariant?: Maybe<CreateDocumentVariantPayload>;
  /** Creates a document + its baseline variant in one call, seeding the variant's Yjs binary. Use this from the editor when minting a new page. */
  createDocumentWithContent?: Maybe<CreateDocumentWithContentPayload>;
  /** Creates a document + baseline variant + symbol_tree row atomically. Used by the editor when promoting an inline Y.Doc subdoc to a persisted symbol. */
  createSymbolWithDocument?: Maybe<CreateSymbolWithDocumentPayload>;
  /** Returns the caller's open draft publish, creating one if none exists. */
  currentDraftPublish?: Maybe<CurrentDraftPublishPayload>;
  /** Deletes a single `Document` using a unique key. */
  deleteDocument?: Maybe<DeleteDocumentPayload>;
  /** Deletes a single `Document` using its globally unique id. */
  deleteDocumentById?: Maybe<DeleteDocumentPayload>;
  /** Deletes a variant; refuses to remove a document's last remaining variant. */
  deleteDocumentVariant?: Maybe<DeleteDocumentVariantPayload>;
  /** Deletes a symbol tree node. All descendant nodes are removed via cascade. */
  deleteSymbolNode?: Maybe<DeleteSymbolNodePayload>;
  /** Deletes a template tree node. All descendant nodes are removed via cascade. */
  deleteTemplateNode?: Maybe<DeleteTemplateNodePayload>;
  /** Deletes a page node. All descendant nodes are removed via cascade. */
  deleteTreeNode?: Maybe<DeleteTreeNodePayload>;
  /** Moves a symbol tree node to a new parent. Updates paths for the node and all its descendants. Raises an error if the move would create a cycle. */
  moveSymbolNode?: Maybe<MoveSymbolNodePayload>;
  /** Moves a template tree node to a new parent. Updates paths for the node and all its descendants. Raises an error if the move would create a cycle. */
  moveTemplateNode?: Maybe<MoveTemplateNodePayload>;
  /** Moves a page node to a new parent (or to root level if `null`). Updates `path`, `sortPath`, and `slugPath` for the node and all its descendants. Optionally sets a new order index. Raises an error if the move would create a cycle. */
  moveTreeNode?: Maybe<MoveTreeNodePayload>;
  /** Publishes a single document synchronously. With p_variant_id null, publishes the baseline variant (lowest order_index). Wraps the op-log infrastructure for backward compatibility. */
  publishDocument?: Maybe<PublishDocumentPayload>;
  /** Adds a publish_content op for the document's default variant. Convenience wrapper around queue_variant_publish_content. */
  queuePublishContent?: Maybe<QueuePublishContentPayload>;
  /** Adds a publish_content op for the given document variant to the caller's draft publish. */
  queueVariantPublishContent?: Maybe<QueueVariantPublishContentPayload>;
  /** Adds an unpublish op for the given document variant to the caller's draft publish. The variant is unpublished when the draft publish is submitted. Mutually exclusive with publish_content on the same variant (see Rule D in append_to_current_publish). */
  queueVariantUnpublish?: Maybe<QueueVariantUnpublishPayload>;
  /** Updates the display name of a symbol tree node (folder or symbol) without affecting its slug. */
  renameSymbolNodeName?: Maybe<RenameSymbolNodeNamePayload>;
  /** Renames the slug of a symbol tree node. Updates the `slugPath` for the node and all its descendants. */
  renameSymbolNodeSlug?: Maybe<RenameSymbolNodeSlugPayload>;
  /** Updates the display name of a template tree node (folder or template) without affecting its slug. */
  renameTemplateNodeName?: Maybe<RenameTemplateNodeNamePayload>;
  /** Renames the slug of a template tree node. Updates the `slugPath` for the node and all its descendants. */
  renameTemplateNodeSlug?: Maybe<RenameTemplateNodeSlugPayload>;
  /** Updates the display name of a tree node (folder or document) without affecting its slug. */
  renameTreeNodeName?: Maybe<RenameTreeNodeNamePayload>;
  /** Renames the slug of a page node. Updates the `slugPath` for the node and all its descendants. */
  renameTreeNodeSlug?: Maybe<RenameTreeNodeSlugPayload>;
  /** Updates the order index of a symbol tree node to change its position among siblings. */
  reorderSymbolNode?: Maybe<ReorderSymbolNodePayload>;
  /** Updates the order index of a template tree node to change its position among siblings. */
  reorderTemplateNode?: Maybe<ReorderTemplateNodePayload>;
  /** Updates the order index of a page node to change its position among siblings. */
  reorderTreeNode?: Maybe<ReorderTreeNodePayload>;
  /** Submits a draft publish for immediate apply. Enqueues the applyPublish worker job. */
  submitPublish?: Maybe<SubmitPublishPayload>;
  /** Updates a single `Document` using a unique key and a patch. */
  updateDocument?: Maybe<UpdateDocumentPayload>;
  /** Updates a single `Document` using its globally unique id and a patch. */
  updateDocumentById?: Maybe<UpdateDocumentPayload>;
  /** Updates display_name / start_at / end_at / order_index for a variant. Use p_clear_start / p_clear_end to set null (omitting the field keeps the existing value). p_order_index null means "leave unchanged". */
  updateDocumentVariantSettings?: Maybe<UpdateDocumentVariantSettingsPayload>;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationAddSymbolNodeArgs = {
  input: AddSymbolNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationAddTemplateNodeArgs = {
  input: AddTemplateNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationAddTreeNodeArgs = {
  input: AddTreeNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCancelPublishArgs = {
  input: CancelPublishInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateDocumentArgs = {
  input: CreateDocumentInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateDocumentVariantArgs = {
  input: CreateDocumentVariantInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateDocumentWithContentArgs = {
  input: CreateDocumentWithContentInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateSymbolWithDocumentArgs = {
  input: CreateSymbolWithDocumentInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCurrentDraftPublishArgs = {
  input: CurrentDraftPublishInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteDocumentArgs = {
  input: DeleteDocumentInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteDocumentByIdArgs = {
  input: DeleteDocumentByIdInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteDocumentVariantArgs = {
  input: DeleteDocumentVariantInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteSymbolNodeArgs = {
  input: DeleteSymbolNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteTemplateNodeArgs = {
  input: DeleteTemplateNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteTreeNodeArgs = {
  input: DeleteTreeNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationMoveSymbolNodeArgs = {
  input: MoveSymbolNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationMoveTemplateNodeArgs = {
  input: MoveTemplateNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationMoveTreeNodeArgs = {
  input: MoveTreeNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationPublishDocumentArgs = {
  input: PublishDocumentInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationQueuePublishContentArgs = {
  input: QueuePublishContentInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationQueueVariantPublishContentArgs = {
  input: QueueVariantPublishContentInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationQueueVariantUnpublishArgs = {
  input: QueueVariantUnpublishInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRenameSymbolNodeNameArgs = {
  input: RenameSymbolNodeNameInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRenameSymbolNodeSlugArgs = {
  input: RenameSymbolNodeSlugInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRenameTemplateNodeNameArgs = {
  input: RenameTemplateNodeNameInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRenameTemplateNodeSlugArgs = {
  input: RenameTemplateNodeSlugInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRenameTreeNodeNameArgs = {
  input: RenameTreeNodeNameInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRenameTreeNodeSlugArgs = {
  input: RenameTreeNodeSlugInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationReorderSymbolNodeArgs = {
  input: ReorderSymbolNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationReorderTemplateNodeArgs = {
  input: ReorderTemplateNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationReorderTreeNodeArgs = {
  input: ReorderTreeNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationSubmitPublishArgs = {
  input: SubmitPublishInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateDocumentArgs = {
  input: UpdateDocumentInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateDocumentByIdArgs = {
  input: UpdateDocumentByIdInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateDocumentVariantSettingsArgs = {
  input: UpdateDocumentVariantSettingsInput;
};

/** An object with a globally unique `ID`. */
export type Node = {
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
};

/** Information about pagination in a connection. */
export type PageInfo = {
  __typename?: 'PageInfo';
  /** When paginating forwards, the cursor to continue. */
  endCursor?: Maybe<Scalars['Cursor']['output']>;
  /** When paginating forwards, are there more items? */
  hasNextPage: Scalars['Boolean']['output'];
  /** When paginating backwards, are there more items? */
  hasPreviousPage: Scalars['Boolean']['output'];
  /** When paginating backwards, the cursor to continue. */
  startCursor?: Maybe<Scalars['Cursor']['output']>;
};

/** A hierarchical page tree for organizing the site structure. */
export type PageNode = DocumentTree & Node & {
  __typename?: 'PageNode';
  /** The variant for this page at a given moment. With `variantId`, returns that variant if it belongs to the page, else the baseline. Without it, returns the published variant whose window contains `at`. Null for folder rows or when nothing matches. */
  activeVariant?: Maybe<DocumentVariant>;
  /** Reads and enables pagination through a set of `DocumentTree`. */
  childDocumentTrees: DocumentTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The active variant for this page right now, falling back to the baseline if nothing is currently published. Null for folder rows. */
  defaultVariant?: Maybe<DocumentVariant>;
  /** Reads a single `Document` that is related to this `DocumentTree`. */
  document?: Maybe<Document>;
  /** Reference to the associated document. Required for document nodes, null for folders. */
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /**
   * Document IDs of every symbol embedded in this page's resolved
   * document, transitively. Use as Next.js cache tags so symbol
   * republishes invalidate embedding pages automatically.
   */
  inlinedSymbolIds: Array<Scalars['UUID']['output']>;
  /** Display name of the document. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `document`. Folders are URL-transparent grouping nodes; documents carry a `document_id` and a `slug_path`. */
  nodeType: DocumentTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `DocumentTree` that is related to this `DocumentTree`. */
  parent?: Maybe<DocumentTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
  path: Scalars['LTree']['output'];
  /**
   * The fully resolved document content as JSON. All `$symbol-ref` nodes are
   * replaced inline with the referenced symbol's content, recursively. The same
   * variant-selection `at` (or `variantId` for draft) is propagated into
   * nested symbols. Only computed when requested.
   */
  resolvedDocument?: Maybe<Scalars['JSON']['output']>;
  /** Unique identifier for the tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings (e.g. `about-us`, `landing.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug?: Maybe<Scalars['String']['output']>;
  /** Materialized slug path for URL resolution (e.g. `products/about-us`). URL-form text — `/`-separated, matches what the public renderer receives in `params.catchAll`. Null for folder nodes — folders are URL-transparent and never contribute to a descendant's slug path. Managed automatically by tree operations. */
  slugPath?: Maybe<Scalars['String']['output']>;
  /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
  sortPath: Scalars['String']['output'];
  /** Document type identifier from the workspace document-type registry. Null for folder nodes and when no registry is configured. */
  type?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
};


/** A hierarchical page tree for organizing the site structure. */
export type PageNodeActiveVariantArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** A hierarchical page tree for organizing the site structure. */
export type PageNodeChildDocumentTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<DocumentTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<DocumentTreeOrderBy>>;
};


/** A hierarchical page tree for organizing the site structure. */
export type PageNodeInlinedSymbolIdsArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** A hierarchical page tree for organizing the site structure. */
export type PageNodeResolvedDocumentArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};

/**
 * Catalogue of application permissions enforced by RLS policies and SQL functions.
 * The single source of truth — exposed through GraphQL so the frontend consumes it
 * from the generated schema. Underscore-separated (resource_action) to satisfy
 * GraphQL enum naming.
 */
export type Permission =
  | 'audit_read'
  | 'content_read'
  | 'content_read_published'
  | 'content_write'
  | 'document_publish'
  | 'publish_read';

/** A publish = the unit of editor intent that groups one or more tree/content operations to apply atomically. Like a git commit. Mutated only via current_draft_publish / submit_publish / cancel_publish RPCs. */
export type Publish = Node & {
  __typename?: 'Publish';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  /** Optional human description ("Q3 release", "Fix typo on /about"). */
  comment?: Maybe<Scalars['String']['output']>;
  contributors: Array<Maybe<Scalars['String']['output']>>;
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Reads and enables pagination through a set of `PublishOperation`. */
  publishOperations: PublishOperationConnection;
  rowId: Scalars['UUID']['output'];
  /** Lifecycle: draft (accumulating ops) → pending → applying → applied | failed. Or draft → cancelled. */
  status: PublishStatus;
  submittedAt?: Maybe<Scalars['Datetime']['output']>;
  submittedBy?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
};


/** A publish = the unit of editor intent that groups one or more tree/content operations to apply atomically. Like a git commit. Mutated only via current_draft_publish / submit_publish / cancel_publish RPCs. */
export type PublishPublishOperationsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<PublishOperationCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<PublishOperationOrderBy>>;
};

export type PublishChangedPayload = {
  __typename?: 'PublishChangedPayload';
  event: Scalars['String']['output'];
  id?: Maybe<Scalars['UUID']['output']>;
  publish?: Maybe<Publish>;
};

/** A condition to be used against `Publish` object types. All fields are tested for equality and combined with a logical ‘and.’ */
export type PublishCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `createdBy` field. */
  createdBy?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `status` field. */
  status?: InputMaybe<PublishStatus>;
};

/** A connection to a list of `Publish` values. */
export type PublishConnection = {
  __typename?: 'PublishConnection';
  /** A list of edges which contains the `Publish` and cursor to aid in pagination. */
  edges: Array<Maybe<PublishEdge>>;
  /** A list of `Publish` objects. */
  nodes: Array<Maybe<Publish>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `Publish` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** All input for the `publishDocument` mutation. */
export type PublishDocumentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>;
  pVariantId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `publishDocument` mutation. */
export type PublishDocumentPayload = {
  __typename?: 'PublishDocumentPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `Document`. May be used by Relay 1. */
  documentEdge?: Maybe<DocumentEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Document>;
};


/** The output of our `publishDocument` mutation. */
export type PublishDocumentPayloadDocumentEdgeArgs = {
  orderBy?: Array<DocumentOrderBy>;
};

/** A `Publish` edge in the connection. */
export type PublishEdge = {
  __typename?: 'PublishEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `Publish` at the end of the edge. */
  node?: Maybe<Publish>;
};

export type PublishHistoryAction =
  | 'publish'
  | 'unpublish';

export type PublishOpKind =
  | 'add'
  | 'delete'
  | 'move'
  | 'publish_content'
  | 'rename_slug'
  | 'unpublish'
  | 'update_metadata';

export type PublishOpStatus =
  | 'applied'
  | 'failed'
  | 'pending'
  | 'skipped';

/** One operation within a publish. Dedup-keyed by (publish_id, tree, target_id, operation) — re-edits UPSERT the latest payload. Inserted by triggers, transitioned by the worker; no direct mutation. */
export type PublishOperation = {
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  operation: PublishOpKind;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  status: PublishOpStatus;
  /** For tree ops: document_tree.id / symbol_tree.id. For publish_content: document_variant.id. */
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
  updatedAt: Scalars['Datetime']['output'];
};

/** One operation within a publish. Dedup-keyed by (publish_id, tree, target_id, operation) — re-edits UPSERT the latest payload. Inserted by triggers, transitioned by the worker; no direct mutation. */
export type PublishOperationAdd = Node & PublishOperation & {
  __typename?: 'PublishOperationAdd';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** Root of the deleted subtree. Reads from deleted_subtree_snapshot when populated; falls back to expected_prior_state otherwise (e.g. a page that was never published). Lets `PublishOperationDelete` carry the displayed name/slug/slugPath that the dangling `documentSource`/`symbolSource` FK can no longer resolve. */
  deletedNode?: Maybe<PublishedTree>;
  documentId?: Maybe<Scalars['UUID']['output']>;
  documentSource?: Maybe<DocumentTree>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  nodeType: Scalars['String']['output'];
  operation: PublishOpKind;
  orderIndex: Scalars['String']['output'];
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Slug path the row had before this op applied. For move/rename_slug/update_metadata: composed from before_tree_state + the current ancestor chain. For delete: read from deleted_subtree_snapshot, or composed from expected_prior_state when the page was never published. Null for ops that don't mutate an existing row's URL (add, publish_content, unpublish, symbol-tree ops). */
  previousSlugPath?: Maybe<Scalars['String']['output']>;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  slug?: Maybe<Scalars['String']['output']>;
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: document_tree.id / symbol_tree.id. For publish_content: document_variant.id. */
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
  type?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
  variant?: Maybe<DocumentVariant>;
};

export type PublishOperationChangedPayload = {
  __typename?: 'PublishOperationChangedPayload';
  event: Scalars['String']['output'];
  id?: Maybe<Scalars['UUID']['output']>;
  operation?: Maybe<PublishOperation>;
};

/**
 * A condition to be used against `PublishOperation` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type PublishOperationCondition = {
  /** Checks for equality with the object’s `operation` field. */
  operation?: InputMaybe<PublishOpKind>;
  /** Checks for equality with the object’s `publishId` field. */
  publishId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `status` field. */
  status?: InputMaybe<PublishOpStatus>;
  /** Checks for equality with the object’s `targetId` field. */
  targetId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `tree` field. */
  tree?: InputMaybe<PublishTreeKind>;
};

/** A connection to a list of `PublishOperation` values. */
export type PublishOperationConnection = {
  __typename?: 'PublishOperationConnection';
  /** A list of edges which contains the `PublishOperation` and cursor to aid in pagination. */
  edges: Array<Maybe<PublishOperationEdge>>;
  /** A list of `PublishOperation` objects. */
  nodes: Array<Maybe<PublishOperation>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `PublishOperation` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** One operation within a publish. Dedup-keyed by (publish_id, tree, target_id, operation) — re-edits UPSERT the latest payload. Inserted by triggers, transitioned by the worker; no direct mutation. */
export type PublishOperationDelete = Node & PublishOperation & {
  __typename?: 'PublishOperationDelete';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** Root of the deleted subtree. Reads from deleted_subtree_snapshot when populated; falls back to expected_prior_state otherwise (e.g. a page that was never published). Lets `PublishOperationDelete` carry the displayed name/slug/slugPath that the dangling `documentSource`/`symbolSource` FK can no longer resolve. */
  deletedNode?: Maybe<PublishedTree>;
  documentSource?: Maybe<DocumentTree>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  operation: PublishOpKind;
  /** Slug path the row had before this op applied. For move/rename_slug/update_metadata: composed from before_tree_state + the current ancestor chain. For delete: read from deleted_subtree_snapshot, or composed from expected_prior_state when the page was never published. Null for ops that don't mutate an existing row's URL (add, publish_content, unpublish, symbol-tree ops). */
  previousSlugPath?: Maybe<Scalars['String']['output']>;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: document_tree.id / symbol_tree.id. For publish_content: document_variant.id. */
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
  updatedAt: Scalars['Datetime']['output'];
  variant?: Maybe<DocumentVariant>;
};

/** A `PublishOperation` edge in the connection. */
export type PublishOperationEdge = {
  __typename?: 'PublishOperationEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `PublishOperation` at the end of the edge. */
  node?: Maybe<PublishOperation>;
};

/** One operation within a publish. Dedup-keyed by (publish_id, tree, target_id, operation) — re-edits UPSERT the latest payload. Inserted by triggers, transitioned by the worker; no direct mutation. */
export type PublishOperationMove = Node & PublishOperation & {
  __typename?: 'PublishOperationMove';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** Root of the deleted subtree. Reads from deleted_subtree_snapshot when populated; falls back to expected_prior_state otherwise (e.g. a page that was never published). Lets `PublishOperationDelete` carry the displayed name/slug/slugPath that the dangling `documentSource`/`symbolSource` FK can no longer resolve. */
  deletedNode?: Maybe<PublishedTree>;
  documentSource?: Maybe<DocumentTree>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  newOrderIndex: Scalars['String']['output'];
  newParentId?: Maybe<Scalars['UUID']['output']>;
  operation: PublishOpKind;
  /** Slug path the row had before this op applied. For move/rename_slug/update_metadata: composed from before_tree_state + the current ancestor chain. For delete: read from deleted_subtree_snapshot, or composed from expected_prior_state when the page was never published. Null for ops that don't mutate an existing row's URL (add, publish_content, unpublish, symbol-tree ops). */
  previousSlugPath?: Maybe<Scalars['String']['output']>;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: document_tree.id / symbol_tree.id. For publish_content: document_variant.id. */
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
  updatedAt: Scalars['Datetime']['output'];
  variant?: Maybe<DocumentVariant>;
};

/** Methods to use when ordering `PublishOperation`. */
export type PublishOperationOrderBy =
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'PUBLISH_ID_ASC'
  | 'PUBLISH_ID_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'TARGET_ID_ASC'
  | 'TARGET_ID_DESC';

/** One operation within a publish. Dedup-keyed by (publish_id, tree, target_id, operation) — re-edits UPSERT the latest payload. Inserted by triggers, transitioned by the worker; no direct mutation. */
export type PublishOperationPublishContent = Node & PublishOperation & {
  __typename?: 'PublishOperationPublishContent';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** Root of the deleted subtree. Reads from deleted_subtree_snapshot when populated; falls back to expected_prior_state otherwise (e.g. a page that was never published). Lets `PublishOperationDelete` carry the displayed name/slug/slugPath that the dangling `documentSource`/`symbolSource` FK can no longer resolve. */
  deletedNode?: Maybe<PublishedTree>;
  documentSource?: Maybe<DocumentTree>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  operation: PublishOpKind;
  /** Slug path the row had before this op applied. For move/rename_slug/update_metadata: composed from before_tree_state + the current ancestor chain. For delete: read from deleted_subtree_snapshot, or composed from expected_prior_state when the page was never published. Null for ops that don't mutate an existing row's URL (add, publish_content, unpublish, symbol-tree ops). */
  previousSlugPath?: Maybe<Scalars['String']['output']>;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: document_tree.id / symbol_tree.id. For publish_content: document_variant.id. */
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
  updatedAt: Scalars['Datetime']['output'];
  variant?: Maybe<DocumentVariant>;
};

/** One operation within a publish. Dedup-keyed by (publish_id, tree, target_id, operation) — re-edits UPSERT the latest payload. Inserted by triggers, transitioned by the worker; no direct mutation. */
export type PublishOperationRenameSlug = Node & PublishOperation & {
  __typename?: 'PublishOperationRenameSlug';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** Root of the deleted subtree. Reads from deleted_subtree_snapshot when populated; falls back to expected_prior_state otherwise (e.g. a page that was never published). Lets `PublishOperationDelete` carry the displayed name/slug/slugPath that the dangling `documentSource`/`symbolSource` FK can no longer resolve. */
  deletedNode?: Maybe<PublishedTree>;
  documentSource?: Maybe<DocumentTree>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  newSlug: Scalars['String']['output'];
  operation: PublishOpKind;
  /** Slug path the row had before this op applied. For move/rename_slug/update_metadata: composed from before_tree_state + the current ancestor chain. For delete: read from deleted_subtree_snapshot, or composed from expected_prior_state when the page was never published. Null for ops that don't mutate an existing row's URL (add, publish_content, unpublish, symbol-tree ops). */
  previousSlugPath?: Maybe<Scalars['String']['output']>;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: document_tree.id / symbol_tree.id. For publish_content: document_variant.id. */
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
  updatedAt: Scalars['Datetime']['output'];
  variant?: Maybe<DocumentVariant>;
};

/** One operation within a publish. Dedup-keyed by (publish_id, tree, target_id, operation) — re-edits UPSERT the latest payload. Inserted by triggers, transitioned by the worker; no direct mutation. */
export type PublishOperationUnpublish = Node & PublishOperation & {
  __typename?: 'PublishOperationUnpublish';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** Root of the deleted subtree. Reads from deleted_subtree_snapshot when populated; falls back to expected_prior_state otherwise (e.g. a page that was never published). Lets `PublishOperationDelete` carry the displayed name/slug/slugPath that the dangling `documentSource`/`symbolSource` FK can no longer resolve. */
  deletedNode?: Maybe<PublishedTree>;
  documentSource?: Maybe<DocumentTree>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  operation: PublishOpKind;
  /** Slug path the row had before this op applied. For move/rename_slug/update_metadata: composed from before_tree_state + the current ancestor chain. For delete: read from deleted_subtree_snapshot, or composed from expected_prior_state when the page was never published. Null for ops that don't mutate an existing row's URL (add, publish_content, unpublish, symbol-tree ops). */
  previousSlugPath?: Maybe<Scalars['String']['output']>;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: document_tree.id / symbol_tree.id. For publish_content: document_variant.id. */
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
  updatedAt: Scalars['Datetime']['output'];
  variant?: Maybe<DocumentVariant>;
};

/** One operation within a publish. Dedup-keyed by (publish_id, tree, target_id, operation) — re-edits UPSERT the latest payload. Inserted by triggers, transitioned by the worker; no direct mutation. */
export type PublishOperationUpdateMetadata = Node & PublishOperation & {
  __typename?: 'PublishOperationUpdateMetadata';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** Root of the deleted subtree. Reads from deleted_subtree_snapshot when populated; falls back to expected_prior_state otherwise (e.g. a page that was never published). Lets `PublishOperationDelete` carry the displayed name/slug/slugPath that the dangling `documentSource`/`symbolSource` FK can no longer resolve. */
  deletedNode?: Maybe<PublishedTree>;
  documentSource?: Maybe<DocumentTree>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  operation: PublishOpKind;
  /** Slug path the row had before this op applied. For move/rename_slug/update_metadata: composed from before_tree_state + the current ancestor chain. For delete: read from deleted_subtree_snapshot, or composed from expected_prior_state when the page was never published. Null for ops that don't mutate an existing row's URL (add, publish_content, unpublish, symbol-tree ops). */
  previousSlugPath?: Maybe<Scalars['String']['output']>;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: document_tree.id / symbol_tree.id. For publish_content: document_variant.id. */
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
  type?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
  variant?: Maybe<DocumentVariant>;
};

/** Methods to use when ordering `Publish`. */
export type PublishOrderBy =
  | 'CREATED_AT_ASC'
  | 'CREATED_AT_DESC'
  | 'CREATED_BY_ASC'
  | 'CREATED_BY_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC';

export type PublishStatus =
  | 'applied'
  | 'applying'
  | 'cancelled'
  | 'draft'
  | 'failed'
  | 'pending';

export type PublishTreeKind =
  | 'document'
  | 'symbol';

/** Mirror of the live/published tree structure. Independent from `document_tree` (the draft) — only updated when a publish is applied. URL resolution reads from here. */
export type PublishedTree = Node & {
  __typename?: 'PublishedTree';
  /** The variant for this published row's document at a given moment. With `variantId`, returns that variant if it belongs to the document, else the baseline. Without it, returns the published variant whose window contains `at`. Null for folder rows or when nothing matches. */
  activeVariant?: Maybe<DocumentVariant>;
  /** Ancestor chain for this row, ordered root → self. Pages tag themselves with `pageCacheTag(slugPath)` for each entry so invalidating any ancestor's slug cascades to every cached descendant. */
  breadcrumb: PublishedTreeConnection;
  /** Reads and enables pagination through a set of `PublishedTree`. */
  childPublishedTrees: PublishedTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** Reads a single `Document` that is related to this `PublishedTree`. */
  document?: Maybe<Document>;
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /**
   * Document IDs of every symbol embedded transitively in this row's
   * resolved content. Empty for folder rows.
   */
  inlinedSymbolIds: Array<Scalars['UUID']['output']>;
  name: Scalars['String']['output'];
  nodeType: DocumentTreeNodeType;
  orderIndex: Scalars['String']['output'];
  /** Reads a single `PublishedTree` that is related to this `PublishedTree`. */
  parent?: Maybe<PublishedTree>;
  parentId?: Maybe<Scalars['UUID']['output']>;
  path: Scalars['LTree']['output'];
  /** When this node was last applied to the mirror. */
  publishedAt: Scalars['Datetime']['output'];
  /** The user whose publish caused the last apply. */
  publishedBy?: Maybe<Scalars['String']['output']>;
  /**
   * Resolved document content for the published row. Returns null for
   * folder rows (no document_id).
   */
  resolvedDocument?: Maybe<Scalars['JSON']['output']>;
  /** Matches the corresponding `document_tree.id` (1:1). Not a FK so the mirror can outlive the draft row in transient states. */
  rowId: Scalars['UUID']['output'];
  slug?: Maybe<Scalars['String']['output']>;
  /** Folders are URL-transparent, so folder rows have null slug_path. */
  slugPath?: Maybe<Scalars['String']['output']>;
  sortPath: Scalars['String']['output'];
  type?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
};


/** Mirror of the live/published tree structure. Independent from `document_tree` (the draft) — only updated when a publish is applied. URL resolution reads from here. */
export type PublishedTreeActiveVariantArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** Mirror of the live/published tree structure. Independent from `document_tree` (the draft) — only updated when a publish is applied. URL resolution reads from here. */
export type PublishedTreeBreadcrumbArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


/** Mirror of the live/published tree structure. Independent from `document_tree` (the draft) — only updated when a publish is applied. URL resolution reads from here. */
export type PublishedTreeChildPublishedTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<PublishedTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<PublishedTreeOrderBy>>;
};


/** Mirror of the live/published tree structure. Independent from `document_tree` (the draft) — only updated when a publish is applied. URL resolution reads from here. */
export type PublishedTreeInlinedSymbolIdsArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** Mirror of the live/published tree structure. Independent from `document_tree` (the draft) — only updated when a publish is applied. URL resolution reads from here. */
export type PublishedTreeResolvedDocumentArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};

/**
 * A condition to be used against `PublishedTree` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type PublishedTreeCondition = {
  /** Checks for equality with the object’s `documentId` field. */
  documentId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `orderIndex` field. */
  orderIndex?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `parentId` field. */
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `path` field. */
  path?: InputMaybe<Scalars['LTree']['input']>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `sortPath` field. */
  sortPath?: InputMaybe<Scalars['String']['input']>;
};

/** A connection to a list of `PublishedTree` values. */
export type PublishedTreeConnection = {
  __typename?: 'PublishedTreeConnection';
  /** A list of edges which contains the `PublishedTree` and cursor to aid in pagination. */
  edges: Array<Maybe<PublishedTreeEdge>>;
  /** A list of `PublishedTree` objects. */
  nodes: Array<Maybe<PublishedTree>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `PublishedTree` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `PublishedTree` edge in the connection. */
export type PublishedTreeEdge = {
  __typename?: 'PublishedTreeEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `PublishedTree` at the end of the edge. */
  node?: Maybe<PublishedTree>;
};

/** Methods to use when ordering `PublishedTree`. */
export type PublishedTreeOrderBy =
  | 'DOCUMENT_ID_ASC'
  | 'DOCUMENT_ID_DESC'
  | 'NATURAL'
  | 'ORDER_INDEX_ASC'
  | 'ORDER_INDEX_DESC'
  | 'PARENT_ID_ASC'
  | 'PARENT_ID_DESC'
  | 'PATH_ASC'
  | 'PATH_DESC'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'SORT_PATH_ASC'
  | 'SORT_PATH_DESC';

/** The root query type which gives access points into the data universe. */
export type Query = Node & {
  __typename?: 'Query';
  /** Reads and enables pagination through a set of `AuditLog`. */
  auditLogs?: Maybe<AuditLogConnection>;
  /** Get a single `AuditPublishDetail`. */
  auditPublishDetail?: Maybe<AuditPublishDetail>;
  /** Reads a single `AuditPublishDetail` using its globally unique `ID`. */
  auditPublishDetailById?: Maybe<AuditPublishDetail>;
  /** Reads and enables pagination through a set of `AuditPublishDetail`. */
  auditPublishDetails?: Maybe<AuditPublishDetailConnection>;
  /** Get a single `AuditTemplateDetail`. */
  auditTemplateDetail?: Maybe<AuditTemplateDetail>;
  /** Reads a single `AuditTemplateDetail` using its globally unique `ID`. */
  auditTemplateDetailById?: Maybe<AuditTemplateDetail>;
  /** Reads and enables pagination through a set of `AuditTemplateDetail`. */
  auditTemplateDetails?: Maybe<AuditTemplateDetailConnection>;
  /** Returns the email address of the currently authenticated user, or null if not authenticated. */
  currentUserEmail?: Maybe<Scalars['String']['output']>;
  /** Returns the ID of the currently authenticated user, or null if not authenticated. */
  currentUserId?: Maybe<Scalars['String']['output']>;
  /** Returns the display name of the currently authenticated user, or null if not authenticated. */
  currentUserName?: Maybe<Scalars['String']['output']>;
  /** Returns the effective application permission set of the current session (e.g. `{document_publish, publish_read}`), or empty if none. Non-application tokens carried in the session are filtered out. */
  currentUserPermissions?: Maybe<Array<Maybe<Permission>>>;
  /** Returns the role of the currently authenticated user (e.g. `user`, `admin`), or null if not authenticated. */
  currentUserRole?: Maybe<Scalars['String']['output']>;
  /** Get a single `Document`. */
  document?: Maybe<Document>;
  /** Reads a single `Document` using its globally unique `ID`. */
  documentById?: Maybe<Document>;
  /** Reads a single `DocumentFolder` using its globally unique `ID`. */
  documentFolderById?: Maybe<DocumentFolder>;
  /** Reads and enables pagination through a set of `DocumentPublishHistory`. */
  documentPublishHistories?: Maybe<DocumentPublishHistoryConnection>;
  /** Get a single `DocumentPublishHistory`. */
  documentPublishHistory?: Maybe<DocumentPublishHistory>;
  /** Reads a single `DocumentPublishHistory` using its globally unique `ID`. */
  documentPublishHistoryById?: Maybe<DocumentPublishHistory>;
  /** Reads and enables pagination through a set of `DocumentTree`. */
  documentTrees?: Maybe<DocumentTreeConnection>;
  /** Get a single `DocumentVariant`. */
  documentVariant?: Maybe<DocumentVariant>;
  /** Reads a single `DocumentVariant` using its globally unique `ID`. */
  documentVariantById?: Maybe<DocumentVariant>;
  /** Reads and enables pagination through a set of `DocumentVariant`. */
  documentVariants?: Maybe<DocumentVariantConnection>;
  /** Reads and enables pagination through a set of `Document`. */
  documents?: Maybe<DocumentConnection>;
  /** Returns the current global draft publish, or null if none exists. Read-only; the draft is created lazily by the next tree-edit trigger or by the `currentDraftPublish` mutation. */
  draftPublish?: Maybe<Publish>;
  /** Returns all page nodes in a subtree as a flat list, ordered for depth-first traversal. Pass `null` as root to get the entire tree. Use `max_depth` to limit traversal depth. */
  fetchSubtree?: Maybe<DocumentTreeConnection>;
  /** Returns all symbol tree nodes in a subtree as a flat list, ordered for depth-first traversal. */
  fetchSymbolSubtree?: Maybe<SymbolTreeConnection>;
  /** Returns all template tree nodes in a subtree as a flat list, ordered for depth-first traversal. */
  fetchTemplateSubtree?: Maybe<TemplateTreeConnection>;
  /** Returns true if the current session holds the named permission (e.g. `document_publish`). */
  hasPermission?: Maybe<Scalars['Boolean']['output']>;
  /** The root query type must be a `Node` to work well with Relay 1 mutations. This just resolves to `query`. */
  id: Scalars['ID']['output'];
  /** Returns true if the current session has an authenticated user. */
  isAuthenticated?: Maybe<Scalars['Boolean']['output']>;
  /** Fetches an object given its globally unique `ID`. */
  node?: Maybe<Node>;
  /** Reads a single `PageNode` using its globally unique `ID`. */
  pageNodeById?: Maybe<PageNode>;
  /** Get a single `Publish`. */
  publish?: Maybe<Publish>;
  /** Reads a single `Publish` using its globally unique `ID`. */
  publishById?: Maybe<Publish>;
  /** Reads a single `PublishOperationAdd` using its globally unique `ID`. */
  publishOperationAddById?: Maybe<PublishOperationAdd>;
  /** Reads a single `PublishOperationDelete` using its globally unique `ID`. */
  publishOperationDeleteById?: Maybe<PublishOperationDelete>;
  /** Reads a single `PublishOperationMove` using its globally unique `ID`. */
  publishOperationMoveById?: Maybe<PublishOperationMove>;
  /** Reads a single `PublishOperationPublishContent` using its globally unique `ID`. */
  publishOperationPublishContentById?: Maybe<PublishOperationPublishContent>;
  /** Reads a single `PublishOperationRenameSlug` using its globally unique `ID`. */
  publishOperationRenameSlugById?: Maybe<PublishOperationRenameSlug>;
  /** Reads a single `PublishOperationUnpublish` using its globally unique `ID`. */
  publishOperationUnpublishById?: Maybe<PublishOperationUnpublish>;
  /** Reads a single `PublishOperationUpdateMetadata` using its globally unique `ID`. */
  publishOperationUpdateMetadataById?: Maybe<PublishOperationUpdateMetadata>;
  /** Reads and enables pagination through a set of `PublishOperation`. */
  publishOperations?: Maybe<PublishOperationConnection>;
  /** Get a single `PublishedTree`. */
  publishedTree?: Maybe<PublishedTree>;
  /** Reads a single `PublishedTree` using its globally unique `ID`. */
  publishedTreeById?: Maybe<PublishedTree>;
  /** Reads and enables pagination through a set of `PublishedTree`. */
  publishedTrees?: Maybe<PublishedTreeConnection>;
  /** Reads and enables pagination through a set of `Publish`. */
  publishes?: Maybe<PublishConnection>;
  /**
   * Exposes the root query type nested one level down. This is helpful for Relay 1
   * which can only query top level fields if they are in a particular form.
   */
  query: Query;
  /** Resolves a variant for a document. With `p_variant_id`, returns that variant if it belongs to the document, else the baseline. Without it, returns the active variant for the given moment (or null if none matches). */
  resolveActiveOrDraftVariant?: Maybe<DocumentVariant>;
  /** Returns the published variant for a document whose schedule window contains the given moment (defaults to now()). Null when no variant matches. */
  resolveActiveVariant?: Maybe<DocumentVariant>;
  /** Returns the active variant for a document at the given moment, falling back to the baseline if nothing is currently published. Null only when the document has no variants. */
  resolveDefaultVariant?: Maybe<DocumentVariant>;
  /**
   * Resolves a page by its URL slug path. Returns the current draft of the
   * named variant (defaults to the baseline). Requires authentication.
   * Falls back to published content for symbols.
   */
  resolvePage?: Maybe<DocumentTree>;
  /**
   * Resolves a page by its URL slug path (e.g. `products/widgets`).
   * Returns the published mirror row at the given moment. Requires the
   * `content_read_published` permission. Use the `resolvedDocument` field
   * to get the fully assembled page content with all symbols inlined.
   */
  resolvePublishedPage?: Maybe<PublishedTree>;
  /** Resolves a URL path against the live (published) tree. The public renderer (service role, content_read_published) uses this; draft reads use resolve_tree_path. Leading and trailing slashes are stripped; otherwise the input matches `slug_path` verbatim (URL-form text). */
  resolvePublishedPath?: Maybe<PublishedTree>;
  /**
   * Resolves a symbol by its path (e.g. `navigation/header`). Returns the
   * symbol whose resolved content reflects the published version at the given
   * moment. Symbols have no published tree mirror, so the row is read from the
   * draft symbol tree and requires the `content_read` permission.
   */
  resolvePublishedSymbol?: Maybe<SymbolTree>;
  /**
   * Resolves a symbol by its path. Returns the current draft of the named variant
   * (defaults to the baseline). Requires authentication.
   */
  resolveSymbol?: Maybe<SymbolTree>;
  /** Resolves a slash-separated path (e.g. `/navigation/header`) to a symbol tree node. Leading and trailing slashes are stripped. */
  resolveSymbolPath?: Maybe<SymbolTree>;
  /** Resolves a slash-separated path (e.g. `navigation/header`) to a template tree node. */
  resolveTemplatePath?: Maybe<TemplateTree>;
  /** Resolves a URL path (e.g. `/products/widgets`) to a page node. Leading and trailing slashes are stripped; the remainder matches `slug_path` verbatim (URL-form text). */
  resolveTreePath?: Maybe<DocumentTree>;
  /** Reads a single `Symbol` using its globally unique `ID`. */
  symbolById?: Maybe<Symbol>;
  /** Returns the direct children of a symbol tree node, ordered by `orderIndex`. Pass `null` to get root-level nodes. */
  symbolChildren?: Maybe<SymbolTreeConnection>;
  /** Reads a single `SymbolFolder` using its globally unique `ID`. */
  symbolFolderById?: Maybe<SymbolFolder>;
  /** Reads and enables pagination through a set of `SymbolTree`. */
  symbolTrees?: Maybe<SymbolTreeConnection>;
  /** Reads a single `Template` using its globally unique `ID`. */
  templateById?: Maybe<Template>;
  /** Returns the direct children of a template tree node, ordered by `orderIndex`. Pass `null` to get root-level nodes. */
  templateChildren?: Maybe<TemplateTreeConnection>;
  /** Reads a single `TemplateFolder` using its globally unique `ID`. */
  templateFolderById?: Maybe<TemplateFolder>;
  /** Reads and enables pagination through a set of `TemplateTree`. */
  templateTrees?: Maybe<TemplateTreeConnection>;
  /** Returns the direct children of a page node, ordered by `orderIndex`. Pass `null` to get root-level nodes. */
  treeChildren?: Maybe<DocumentTreeConnection>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditLogsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<AuditLogCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<AuditLogOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditPublishDetailArgs = {
  auditId: Scalars['UUID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditPublishDetailByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditPublishDetailsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<AuditPublishDetailCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<AuditPublishDetailOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditTemplateDetailArgs = {
  auditId: Scalars['UUID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditTemplateDetailByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditTemplateDetailsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<AuditTemplateDetailCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<AuditTemplateDetailOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryDocumentArgs = {
  rowId: Scalars['UUID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryDocumentByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryDocumentFolderByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryDocumentPublishHistoriesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<DocumentPublishHistoryCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<DocumentPublishHistoryOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryDocumentPublishHistoryArgs = {
  rowId: Scalars['UUID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryDocumentPublishHistoryByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryDocumentTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<DocumentTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<DocumentTreeOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryDocumentVariantArgs = {
  rowId: Scalars['UUID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryDocumentVariantByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryDocumentVariantsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<DocumentVariantCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<DocumentVariantOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryDocumentsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<DocumentCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<DocumentOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryFetchSubtreeArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pMaxDepth?: InputMaybe<Scalars['Int']['input']>;
  pRootId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryFetchSymbolSubtreeArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pMaxDepth?: InputMaybe<Scalars['Int']['input']>;
  pRootId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryFetchTemplateSubtreeArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pMaxDepth?: InputMaybe<Scalars['Int']['input']>;
  pRootId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryHasPermissionArgs = {
  pPermission?: InputMaybe<Permission>;
};


/** The root query type which gives access points into the data universe. */
export type QueryNodeArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPageNodeByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishArgs = {
  rowId: Scalars['UUID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishOperationAddByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishOperationDeleteByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishOperationMoveByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishOperationPublishContentByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishOperationRenameSlugByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishOperationUnpublishByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishOperationUpdateMetadataByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishOperationsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<PublishOperationCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<PublishOperationOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishedTreeArgs = {
  rowId: Scalars['UUID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishedTreeByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishedTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<PublishedTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<PublishedTreeOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryPublishesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<PublishCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<PublishOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryResolveActiveOrDraftVariantArgs = {
  pAt?: InputMaybe<Scalars['Datetime']['input']>;
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>;
  pVariantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryResolveActiveVariantArgs = {
  pAt?: InputMaybe<Scalars['Datetime']['input']>;
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryResolveDefaultVariantArgs = {
  pAt?: InputMaybe<Scalars['Datetime']['input']>;
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryResolvePageArgs = {
  slugPath: Scalars['String']['input'];
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryResolvePublishedPageArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  slugPath: Scalars['String']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryResolvePublishedPathArgs = {
  pUrlPath: Scalars['String']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryResolvePublishedSymbolArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  slugPath: Scalars['String']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryResolveSymbolArgs = {
  slugPath: Scalars['String']['input'];
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryResolveSymbolPathArgs = {
  pUrlPath: Scalars['String']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryResolveTemplatePathArgs = {
  pUrlPath: Scalars['String']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryResolveTreePathArgs = {
  pUrlPath: Scalars['String']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QuerySymbolByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QuerySymbolChildrenArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pParentId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QuerySymbolFolderByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QuerySymbolTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<SymbolTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<SymbolTreeOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryTemplateByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryTemplateChildrenArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pParentId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryTemplateFolderByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryTemplateTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<TemplateTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<TemplateTreeOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryTreeChildrenArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pParentId?: InputMaybe<Scalars['UUID']['input']>;
};

/** All input for the `queuePublishContent` mutation. */
export type QueuePublishContentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `queuePublishContent` mutation. */
export type QueuePublishContentPayload = {
  __typename?: 'QueuePublishContentPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `PublishOperation`. May be used by Relay 1. */
  publishOperationEdge?: Maybe<PublishOperationEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<PublishOperation>;
};


/** The output of our `queuePublishContent` mutation. */
export type QueuePublishContentPayloadPublishOperationEdgeArgs = {
  orderBy?: Array<PublishOperationOrderBy>;
};

/** All input for the `queueVariantPublishContent` mutation. */
export type QueueVariantPublishContentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pVariantId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `queueVariantPublishContent` mutation. */
export type QueueVariantPublishContentPayload = {
  __typename?: 'QueueVariantPublishContentPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `PublishOperation`. May be used by Relay 1. */
  publishOperationEdge?: Maybe<PublishOperationEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<PublishOperation>;
};


/** The output of our `queueVariantPublishContent` mutation. */
export type QueueVariantPublishContentPayloadPublishOperationEdgeArgs = {
  orderBy?: Array<PublishOperationOrderBy>;
};

/** All input for the `queueVariantUnpublish` mutation. */
export type QueueVariantUnpublishInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pVariantId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `queueVariantUnpublish` mutation. */
export type QueueVariantUnpublishPayload = {
  __typename?: 'QueueVariantUnpublishPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `PublishOperation`. May be used by Relay 1. */
  publishOperationEdge?: Maybe<PublishOperationEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<PublishOperation>;
};


/** The output of our `queueVariantUnpublish` mutation. */
export type QueueVariantUnpublishPayloadPublishOperationEdgeArgs = {
  orderBy?: Array<PublishOperationOrderBy>;
};

/** All input for the `renameSymbolNodeName` mutation. */
export type RenameSymbolNodeNameInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewName: Scalars['String']['input'];
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `renameSymbolNodeName` mutation. */
export type RenameSymbolNodeNamePayload = {
  __typename?: 'RenameSymbolNodeNamePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<SymbolTree>;
  /** An edge for our `SymbolTree`. May be used by Relay 1. */
  symbolTreeEdge?: Maybe<SymbolTreeEdge>;
};


/** The output of our `renameSymbolNodeName` mutation. */
export type RenameSymbolNodeNamePayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>;
};

/** All input for the `renameSymbolNodeSlug` mutation. */
export type RenameSymbolNodeSlugInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewSlug: Scalars['String']['input'];
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `renameSymbolNodeSlug` mutation. */
export type RenameSymbolNodeSlugPayload = {
  __typename?: 'RenameSymbolNodeSlugPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<SymbolTree>;
  /** An edge for our `SymbolTree`. May be used by Relay 1. */
  symbolTreeEdge?: Maybe<SymbolTreeEdge>;
};


/** The output of our `renameSymbolNodeSlug` mutation. */
export type RenameSymbolNodeSlugPayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>;
};

/** All input for the `renameTemplateNodeName` mutation. */
export type RenameTemplateNodeNameInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewName: Scalars['String']['input'];
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `renameTemplateNodeName` mutation. */
export type RenameTemplateNodeNamePayload = {
  __typename?: 'RenameTemplateNodeNamePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<TemplateTree>;
  /** An edge for our `TemplateTree`. May be used by Relay 1. */
  templateTreeEdge?: Maybe<TemplateTreeEdge>;
};


/** The output of our `renameTemplateNodeName` mutation. */
export type RenameTemplateNodeNamePayloadTemplateTreeEdgeArgs = {
  orderBy?: Array<TemplateTreeOrderBy>;
};

/** All input for the `renameTemplateNodeSlug` mutation. */
export type RenameTemplateNodeSlugInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewSlug: Scalars['String']['input'];
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `renameTemplateNodeSlug` mutation. */
export type RenameTemplateNodeSlugPayload = {
  __typename?: 'RenameTemplateNodeSlugPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<TemplateTree>;
  /** An edge for our `TemplateTree`. May be used by Relay 1. */
  templateTreeEdge?: Maybe<TemplateTreeEdge>;
};


/** The output of our `renameTemplateNodeSlug` mutation. */
export type RenameTemplateNodeSlugPayloadTemplateTreeEdgeArgs = {
  orderBy?: Array<TemplateTreeOrderBy>;
};

/** All input for the `renameTreeNodeName` mutation. */
export type RenameTreeNodeNameInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewName: Scalars['String']['input'];
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `renameTreeNodeName` mutation. */
export type RenameTreeNodeNamePayload = {
  __typename?: 'RenameTreeNodeNamePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `DocumentTree`. May be used by Relay 1. */
  documentTreeEdge?: Maybe<DocumentTreeEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<DocumentTree>;
};


/** The output of our `renameTreeNodeName` mutation. */
export type RenameTreeNodeNamePayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>;
};

/** All input for the `renameTreeNodeSlug` mutation. */
export type RenameTreeNodeSlugInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewSlug: Scalars['String']['input'];
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `renameTreeNodeSlug` mutation. */
export type RenameTreeNodeSlugPayload = {
  __typename?: 'RenameTreeNodeSlugPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `DocumentTree`. May be used by Relay 1. */
  documentTreeEdge?: Maybe<DocumentTreeEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<DocumentTree>;
};


/** The output of our `renameTreeNodeSlug` mutation. */
export type RenameTreeNodeSlugPayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>;
};

/** All input for the `reorderSymbolNode` mutation. */
export type ReorderSymbolNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewOrderIndex: Scalars['String']['input'];
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `reorderSymbolNode` mutation. */
export type ReorderSymbolNodePayload = {
  __typename?: 'ReorderSymbolNodePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<SymbolTree>;
  /** An edge for our `SymbolTree`. May be used by Relay 1. */
  symbolTreeEdge?: Maybe<SymbolTreeEdge>;
};


/** The output of our `reorderSymbolNode` mutation. */
export type ReorderSymbolNodePayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>;
};

/** All input for the `reorderTemplateNode` mutation. */
export type ReorderTemplateNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewOrderIndex: Scalars['String']['input'];
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `reorderTemplateNode` mutation. */
export type ReorderTemplateNodePayload = {
  __typename?: 'ReorderTemplateNodePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<TemplateTree>;
  /** An edge for our `TemplateTree`. May be used by Relay 1. */
  templateTreeEdge?: Maybe<TemplateTreeEdge>;
};


/** The output of our `reorderTemplateNode` mutation. */
export type ReorderTemplateNodePayloadTemplateTreeEdgeArgs = {
  orderBy?: Array<TemplateTreeOrderBy>;
};

/** All input for the `reorderTreeNode` mutation. */
export type ReorderTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewOrderIndex: Scalars['String']['input'];
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `reorderTreeNode` mutation. */
export type ReorderTreeNodePayload = {
  __typename?: 'ReorderTreeNodePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `DocumentTree`. May be used by Relay 1. */
  documentTreeEdge?: Maybe<DocumentTreeEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<DocumentTree>;
};


/** The output of our `reorderTreeNode` mutation. */
export type ReorderTreeNodePayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>;
};

/** All input for the `submitPublish` mutation. */
export type SubmitPublishInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pComment?: InputMaybe<Scalars['String']['input']>;
  pPublishId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `submitPublish` mutation. */
export type SubmitPublishPayload = {
  __typename?: 'SubmitPublishPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `Publish`. May be used by Relay 1. */
  publishEdge?: Maybe<PublishEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Publish>;
};


/** The output of our `submitPublish` mutation. */
export type SubmitPublishPayloadPublishEdgeArgs = {
  orderBy?: Array<PublishOrderBy>;
};

/** The root subscription type: contains realtime events you can subscribe to with the `subscription` operation. */
export type Subscription = {
  __typename?: 'Subscription';
  /** Event stream for document_tree rows (insert/update/delete). */
  documentTreeChanged?: Maybe<DocumentTreeChangedPayload>;
  /**
   * Global event stream for document_variant lifecycle (create / update /
   * delete).
   */
  documentVariantChanged?: Maybe<DocumentVariantChangedPayload>;
  /**
   * Event stream for document_variant lifecycle scoped to a single
   * document.
   */
  documentVariantChangedForDocument?: Maybe<DocumentVariantChangedPayload>;
  /** Event stream for publish status changes. */
  publishChanged?: Maybe<PublishChangedPayload>;
  /** Event stream for publish_operation rows. */
  publishOperationChanged?: Maybe<PublishOperationChangedPayload>;
  /** Event stream for symbol_tree rows (insert/update/delete). */
  symbolTreeChanged?: Maybe<SymbolTreeChangedPayload>;
  /** Event stream for template_tree rows (insert/update/delete). */
  templateTreeChanged?: Maybe<TemplateTreeChangedPayload>;
};


/** The root subscription type: contains realtime events you can subscribe to with the `subscription` operation. */
export type SubscriptionDocumentVariantChangedForDocumentArgs = {
  documentId: Scalars['UUID']['input'];
};

/** A hierarchical tree for organizing reusable symbols. */
export type Symbol = Node & SymbolTree & {
  __typename?: 'Symbol';
  /** The variant for this symbol at a given moment. With `variantId`, returns that variant if it belongs to the symbol, else the baseline. Without it, returns the published variant whose window contains `at`. Null for folder rows or when nothing matches. */
  activeVariant?: Maybe<DocumentVariant>;
  /** Reads and enables pagination through a set of `SymbolTree`. */
  childSymbolTrees: SymbolTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The active variant for this symbol right now, falling back to the baseline if nothing is currently published. Null for folder rows. */
  defaultVariant?: Maybe<DocumentVariant>;
  /** Reads a single `Document` that is related to this `SymbolTree`. */
  document?: Maybe<Document>;
  /** Reference to the symbol document. Required for symbol nodes, null for folders. */
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /**
   * Document IDs of every symbol embedded transitively in this symbol's
   * resolved content. Tag-equivalent of PageNode.inlinedSymbolIds.
   */
  inlinedSymbolIds: Array<Scalars['UUID']['output']>;
  /** Display name of the symbol or folder. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `symbol`. */
  nodeType: SymbolTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `SymbolTree` that is related to this `SymbolTree`. */
  parent?: Maybe<SymbolTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
  path: Scalars['LTree']['output'];
  /**
   * The fully resolved symbol content as JSON. Nested symbol references are
   * inlined recursively. Only computed when requested.
   */
  resolvedDocument?: Maybe<Scalars['JSON']['output']>;
  /** Unique identifier for the symbol tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings (e.g. `header`, `cta.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Materialized slug path for symbol resolution (e.g. `navigation/header`). URL-form text — `/`-separated. Managed automatically by tree operations. */
  slugPath: Scalars['String']['output'];
  /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
  sortPath: Scalars['String']['output'];
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
};


/** A hierarchical tree for organizing reusable symbols. */
export type SymbolActiveVariantArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** A hierarchical tree for organizing reusable symbols. */
export type SymbolChildSymbolTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<SymbolTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<SymbolTreeOrderBy>>;
};


/** A hierarchical tree for organizing reusable symbols. */
export type SymbolInlinedSymbolIdsArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** A hierarchical tree for organizing reusable symbols. */
export type SymbolResolvedDocumentArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};

/** A hierarchical tree for organizing reusable symbols. */
export type SymbolFolder = Node & SymbolTree & {
  __typename?: 'SymbolFolder';
  /** The variant for this symbol at a given moment. With `variantId`, returns that variant if it belongs to the symbol, else the baseline. Without it, returns the published variant whose window contains `at`. Null for folder rows or when nothing matches. */
  activeVariant?: Maybe<DocumentVariant>;
  /** Reads and enables pagination through a set of `SymbolTree`. */
  childSymbolTrees: SymbolTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The active variant for this symbol right now, falling back to the baseline if nothing is currently published. Null for folder rows. */
  defaultVariant?: Maybe<DocumentVariant>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the symbol or folder. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `symbol`. */
  nodeType: SymbolTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `SymbolTree` that is related to this `SymbolTree`. */
  parent?: Maybe<SymbolTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the symbol tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings (e.g. `header`, `cta.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Materialized slug path for symbol resolution (e.g. `navigation/header`). URL-form text — `/`-separated. Managed automatically by tree operations. */
  slugPath: Scalars['String']['output'];
  /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
  sortPath: Scalars['String']['output'];
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
};


/** A hierarchical tree for organizing reusable symbols. */
export type SymbolFolderActiveVariantArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** A hierarchical tree for organizing reusable symbols. */
export type SymbolFolderChildSymbolTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<SymbolTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<SymbolTreeOrderBy>>;
};

/** A hierarchical tree for organizing reusable symbols. */
export type SymbolTree = {
  /** Reads and enables pagination through a set of `SymbolTree`. */
  childSymbolTrees: SymbolTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the symbol or folder. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `symbol`. */
  nodeType: SymbolTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `SymbolTree` that is related to this `SymbolTree`. */
  parent?: Maybe<SymbolTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the symbol tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings (e.g. `header`, `cta.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Materialized slug path for symbol resolution (e.g. `navigation/header`). URL-form text — `/`-separated. Managed automatically by tree operations. */
  slugPath: Scalars['String']['output'];
  /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
  sortPath: Scalars['String']['output'];
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
};


/** A hierarchical tree for organizing reusable symbols. */
export type SymbolTreeChildSymbolTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};

export type SymbolTreeChangedPayload = {
  __typename?: 'SymbolTreeChangedPayload';
  event: Scalars['String']['output'];
  id?: Maybe<Scalars['UUID']['output']>;
  row?: Maybe<SymbolTree>;
};

/**
 * A condition to be used against `SymbolTree` object types. All fields are tested
 * for equality and combined with a logical ‘and.’
 */
export type SymbolTreeCondition = {
  /** Checks for equality with the object’s `orderIndex` field. */
  orderIndex?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `parentId` field. */
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `path` field. */
  path?: InputMaybe<Scalars['LTree']['input']>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `slug` field. */
  slug?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `slugPath` field. */
  slugPath?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `sortPath` field. */
  sortPath?: InputMaybe<Scalars['String']['input']>;
};

/** A connection to a list of `SymbolTree` values. */
export type SymbolTreeConnection = {
  __typename?: 'SymbolTreeConnection';
  /** A list of edges which contains the `SymbolTree` and cursor to aid in pagination. */
  edges: Array<Maybe<SymbolTreeEdge>>;
  /** A list of `SymbolTree` objects. */
  nodes: Array<Maybe<SymbolTree>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `SymbolTree` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `SymbolTree` edge in the connection. */
export type SymbolTreeEdge = {
  __typename?: 'SymbolTreeEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `SymbolTree` at the end of the edge. */
  node?: Maybe<SymbolTree>;
};

export type SymbolTreeNodeType =
  | 'folder'
  | 'symbol';

/** Methods to use when ordering `SymbolTree`. */
export type SymbolTreeOrderBy =
  | 'NATURAL'
  | 'ORDER_INDEX_ASC'
  | 'ORDER_INDEX_DESC'
  | 'PARENT_ID_ASC'
  | 'PARENT_ID_DESC'
  | 'PATH_ASC'
  | 'PATH_DESC'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'SLUG_ASC'
  | 'SLUG_DESC'
  | 'SLUG_PATH_ASC'
  | 'SLUG_PATH_DESC'
  | 'SORT_PATH_ASC'
  | 'SORT_PATH_DESC';

/** A hierarchical tree for organizing page templates. */
export type Template = Node & TemplateTree & {
  __typename?: 'Template';
  /** Reads and enables pagination through a set of `TemplateTree`. */
  childTemplateTrees: TemplateTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** Reads a single `Document` that is related to this `TemplateTree`. */
  document?: Maybe<Document>;
  /** Reference to the template document. Required for template nodes, null for folders. */
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the template or folder. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `template`. */
  nodeType: TemplateTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `TemplateTree` that is related to this `TemplateTree`. */
  parent?: Maybe<TemplateTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the template tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings. Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Materialized slug path for template resolution (URL-form, `/`-separated). Managed automatically by tree operations. */
  slugPath: Scalars['String']['output'];
  /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
  sortPath: Scalars['String']['output'];
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
};


/** A hierarchical tree for organizing page templates. */
export type TemplateChildTemplateTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<TemplateTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<TemplateTreeOrderBy>>;
};

/** A hierarchical tree for organizing page templates. */
export type TemplateFolder = Node & TemplateTree & {
  __typename?: 'TemplateFolder';
  /** Reads and enables pagination through a set of `TemplateTree`. */
  childTemplateTrees: TemplateTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the template or folder. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `template`. */
  nodeType: TemplateTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `TemplateTree` that is related to this `TemplateTree`. */
  parent?: Maybe<TemplateTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the template tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings. Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Materialized slug path for template resolution (URL-form, `/`-separated). Managed automatically by tree operations. */
  slugPath: Scalars['String']['output'];
  /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
  sortPath: Scalars['String']['output'];
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
};


/** A hierarchical tree for organizing page templates. */
export type TemplateFolderChildTemplateTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<TemplateTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<TemplateTreeOrderBy>>;
};

/** A hierarchical tree for organizing page templates. */
export type TemplateTree = {
  /** Reads and enables pagination through a set of `TemplateTree`. */
  childTemplateTrees: TemplateTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the template or folder. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `template`. */
  nodeType: TemplateTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `TemplateTree` that is related to this `TemplateTree`. */
  parent?: Maybe<TemplateTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the template tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings. Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Materialized slug path for template resolution (URL-form, `/`-separated). Managed automatically by tree operations. */
  slugPath: Scalars['String']['output'];
  /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
  sortPath: Scalars['String']['output'];
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
};


/** A hierarchical tree for organizing page templates. */
export type TemplateTreeChildTemplateTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};

export type TemplateTreeChangedPayload = {
  __typename?: 'TemplateTreeChangedPayload';
  event: Scalars['String']['output'];
  id?: Maybe<Scalars['UUID']['output']>;
  row?: Maybe<TemplateTree>;
};

/**
 * A condition to be used against `TemplateTree` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type TemplateTreeCondition = {
  /** Checks for equality with the object’s `orderIndex` field. */
  orderIndex?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `parentId` field. */
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `path` field. */
  path?: InputMaybe<Scalars['LTree']['input']>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `slug` field. */
  slug?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `slugPath` field. */
  slugPath?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `sortPath` field. */
  sortPath?: InputMaybe<Scalars['String']['input']>;
};

/** A connection to a list of `TemplateTree` values. */
export type TemplateTreeConnection = {
  __typename?: 'TemplateTreeConnection';
  /** A list of edges which contains the `TemplateTree` and cursor to aid in pagination. */
  edges: Array<Maybe<TemplateTreeEdge>>;
  /** A list of `TemplateTree` objects. */
  nodes: Array<Maybe<TemplateTree>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `TemplateTree` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `TemplateTree` edge in the connection. */
export type TemplateTreeEdge = {
  __typename?: 'TemplateTreeEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `TemplateTree` at the end of the edge. */
  node?: Maybe<TemplateTree>;
};

export type TemplateTreeNodeType =
  | 'folder'
  | 'template';

/** Methods to use when ordering `TemplateTree`. */
export type TemplateTreeOrderBy =
  | 'NATURAL'
  | 'ORDER_INDEX_ASC'
  | 'ORDER_INDEX_DESC'
  | 'PARENT_ID_ASC'
  | 'PARENT_ID_DESC'
  | 'PATH_ASC'
  | 'PATH_DESC'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'SLUG_ASC'
  | 'SLUG_DESC'
  | 'SLUG_PATH_ASC'
  | 'SLUG_PATH_DESC'
  | 'SORT_PATH_ASC'
  | 'SORT_PATH_DESC';

/** All input for the `updateDocumentById` mutation. */
export type UpdateDocumentByIdInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  /** The globally unique `ID` which will identify a single `Document` to be updated. */
  id: Scalars['ID']['input'];
  /** An object where the defined keys will be set on the `Document` being updated. */
  patch: DocumentPatch;
};

/** All input for the `updateDocument` mutation. */
export type UpdateDocumentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  /** An object where the defined keys will be set on the `Document` being updated. */
  patch: DocumentPatch;
  rowId: Scalars['UUID']['input'];
};

/** The output of our update `Document` mutation. */
export type UpdateDocumentPayload = {
  __typename?: 'UpdateDocumentPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** The `Document` that was updated by this mutation. */
  document?: Maybe<Document>;
  /** An edge for our `Document`. May be used by Relay 1. */
  documentEdge?: Maybe<DocumentEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
};


/** The output of our update `Document` mutation. */
export type UpdateDocumentPayloadDocumentEdgeArgs = {
  orderBy?: Array<DocumentOrderBy>;
};

/** All input for the `updateDocumentVariantSettings` mutation. */
export type UpdateDocumentVariantSettingsInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pClearEnd?: InputMaybe<Scalars['Boolean']['input']>;
  pClearStart?: InputMaybe<Scalars['Boolean']['input']>;
  pDisplayName?: InputMaybe<Scalars['String']['input']>;
  pEndAt?: InputMaybe<Scalars['Datetime']['input']>;
  pOrderIndex?: InputMaybe<Scalars['String']['input']>;
  pStartAt?: InputMaybe<Scalars['Datetime']['input']>;
  pVariantId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `updateDocumentVariantSettings` mutation. */
export type UpdateDocumentVariantSettingsPayload = {
  __typename?: 'UpdateDocumentVariantSettingsPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `DocumentVariant`. May be used by Relay 1. */
  documentVariantEdge?: Maybe<DocumentVariantEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<DocumentVariant>;
};


/** The output of our `updateDocumentVariantSettings` mutation. */
export type UpdateDocumentVariantSettingsPayloadDocumentVariantEdgeArgs = {
  orderBy?: Array<DocumentVariantOrderBy>;
};

type DocumentTreeRow_DocumentFolder_Fragment = { __typename?: 'DocumentFolder', rowId: string, parentId?: string | null, slug?: string | null, orderIndex: string, sortPath: string, name: string, nodeType: DocumentTreeNodeType } & { ' $fragmentName'?: 'DocumentTreeRow_DocumentFolder_Fragment' };

type DocumentTreeRow_PageNode_Fragment = { __typename?: 'PageNode', slugPath?: string | null, type?: string | null, documentId?: string | null, rowId: string, parentId?: string | null, slug?: string | null, orderIndex: string, sortPath: string, name: string, nodeType: DocumentTreeNodeType } & { ' $fragmentName'?: 'DocumentTreeRow_PageNode_Fragment' };

export type DocumentTreeRowFragment =
  | DocumentTreeRow_DocumentFolder_Fragment
  | DocumentTreeRow_PageNode_Fragment
;

type WorkspaceBreadcrumbDocument_DocumentFolder_Fragment = { __typename?: 'DocumentFolder', rowId: string, slug?: string | null, name: string, nodeType: DocumentTreeNodeType } & { ' $fragmentName'?: 'WorkspaceBreadcrumbDocument_DocumentFolder_Fragment' };

type WorkspaceBreadcrumbDocument_PageNode_Fragment = { __typename?: 'PageNode', type?: string | null, documentId?: string | null, rowId: string, slug?: string | null, name: string, nodeType: DocumentTreeNodeType } & { ' $fragmentName'?: 'WorkspaceBreadcrumbDocument_PageNode_Fragment' };

export type WorkspaceBreadcrumbDocumentFragment =
  | WorkspaceBreadcrumbDocument_DocumentFolder_Fragment
  | WorkspaceBreadcrumbDocument_PageNode_Fragment
;

export type FetchDocumentTreeNodeQueryVariables = Exact<{
  rowId: Scalars['UUID']['input'];
}>;


export type FetchDocumentTreeNodeQuery = { __typename?: 'Query', documentTrees?: { __typename?: 'DocumentTreeConnection', nodes: Array<
      | (
        { __typename?: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment;'WorkspaceBreadcrumbDocument_DocumentFolder_Fragment': WorkspaceBreadcrumbDocument_DocumentFolder_Fragment } }
      )
      | (
        { __typename?: 'PageNode', defaultVariant?: { __typename?: 'DocumentVariant', rowId: string } | null }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment;'WorkspaceBreadcrumbDocument_PageNode_Fragment': WorkspaceBreadcrumbDocument_PageNode_Fragment } }
      )
     | null> } | null };

export type FetchSubtreeQueryVariables = Exact<{
  rootId?: InputMaybe<Scalars['UUID']['input']>;
}>;


export type FetchSubtreeQuery = { __typename?: 'Query', fetchSubtree?: { __typename?: 'DocumentTreeConnection', nodes: Array<
      | (
        { __typename?: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename?: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null> } | null };

export type AddTreeNodeMutationVariables = Exact<{
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  slug: Scalars['String']['input'];
  orderIndex?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  type?: InputMaybe<Scalars['String']['input']>;
  documentId?: InputMaybe<Scalars['UUID']['input']>;
  nodeType?: InputMaybe<DocumentTreeNodeType>;
}>;


export type AddTreeNodeMutation = { __typename?: 'Mutation', addTreeNode?: { __typename?: 'AddTreeNodePayload', result?:
      | (
        { __typename?: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename?: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type MoveTreeNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
  newParentId?: InputMaybe<Scalars['UUID']['input']>;
  newOrderIndex?: InputMaybe<Scalars['String']['input']>;
}>;


export type MoveTreeNodeMutation = { __typename?: 'Mutation', moveTreeNode?: { __typename?: 'MoveTreeNodePayload', result?:
      | (
        { __typename?: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename?: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type ReorderTreeNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
  newOrderIndex: Scalars['String']['input'];
}>;


export type ReorderTreeNodeMutation = { __typename?: 'Mutation', reorderTreeNode?: { __typename?: 'ReorderTreeNodePayload', result?:
      | { __typename?: 'DocumentFolder', rowId: string, orderIndex: string, sortPath: string }
      | { __typename?: 'PageNode', rowId: string, orderIndex: string, sortPath: string }
     | null } | null };

export type DeleteTreeNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
}>;


export type DeleteTreeNodeMutation = { __typename?: 'Mutation', deleteTreeNode?: { __typename?: 'DeleteTreeNodePayload', result?: string | null } | null };

export type CreateDocumentMutationVariables = Exact<{
  rowId: Scalars['UUID']['input'];
  data: Scalars['Base64EncodedBinary']['input'];
}>;


export type CreateDocumentMutation = { __typename?: 'Mutation', createDocumentWithContent?: { __typename?: 'CreateDocumentWithContentPayload', result?: { __typename?: 'DocumentVariant', documentId: string } | null } | null };

export type RenameTreeNodeMutationVariables = Exact<{
  rowId: Scalars['UUID']['input'];
  name: Scalars['String']['input'];
}>;


export type RenameTreeNodeMutation = { __typename?: 'Mutation', renameTreeNodeName?: { __typename?: 'RenameTreeNodeNamePayload', result?:
      | (
        { __typename?: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename?: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type AddFolderMutationVariables = Exact<{
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
}>;


export type AddFolderMutation = { __typename?: 'Mutation', addTreeNode?: { __typename?: 'AddTreeNodePayload', result?:
      | (
        { __typename?: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename?: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type DocumentTreeChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type DocumentTreeChangedSubscription = { __typename?: 'Subscription', documentTreeChanged?: { __typename?: 'DocumentTreeChangedPayload', event: string, id?: string | null, row?:
      | (
        { __typename?: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename?: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type DocumentVariantFragment = { __typename?: 'DocumentVariant', rowId: string, documentId: string, displayName: string, startAt?: string | null, endAt?: string | null, orderIndex: string, status: DocumentStatus } & { ' $fragmentName'?: 'DocumentVariantFragment' };

export type FetchDocumentVariantsQueryVariables = Exact<{
  documentId: Scalars['UUID']['input'];
}>;


export type FetchDocumentVariantsQuery = { __typename?: 'Query', documentVariants?: { __typename?: 'DocumentVariantConnection', nodes: Array<(
      { __typename?: 'DocumentVariant' }
      & { ' $fragmentRefs'?: { 'DocumentVariantFragment': DocumentVariantFragment } }
    ) | null> } | null };

export type CreateDocumentVariantMutationVariables = Exact<{
  documentId: Scalars['UUID']['input'];
  displayName: Scalars['String']['input'];
  variantId?: InputMaybe<Scalars['UUID']['input']>;
  startAt?: InputMaybe<Scalars['Datetime']['input']>;
  endAt?: InputMaybe<Scalars['Datetime']['input']>;
  orderIndex?: InputMaybe<Scalars['String']['input']>;
}>;


export type CreateDocumentVariantMutation = { __typename?: 'Mutation', createDocumentVariant?: { __typename?: 'CreateDocumentVariantPayload', result?: (
      { __typename?: 'DocumentVariant' }
      & { ' $fragmentRefs'?: { 'DocumentVariantFragment': DocumentVariantFragment } }
    ) | null } | null };

export type UpdateDocumentVariantSettingsMutationVariables = Exact<{
  variantId: Scalars['UUID']['input'];
  displayName?: InputMaybe<Scalars['String']['input']>;
  startAt?: InputMaybe<Scalars['Datetime']['input']>;
  endAt?: InputMaybe<Scalars['Datetime']['input']>;
  clearStart?: InputMaybe<Scalars['Boolean']['input']>;
  clearEnd?: InputMaybe<Scalars['Boolean']['input']>;
  orderIndex?: InputMaybe<Scalars['String']['input']>;
}>;


export type UpdateDocumentVariantSettingsMutation = { __typename?: 'Mutation', updateDocumentVariantSettings?: { __typename?: 'UpdateDocumentVariantSettingsPayload', result?: (
      { __typename?: 'DocumentVariant' }
      & { ' $fragmentRefs'?: { 'DocumentVariantFragment': DocumentVariantFragment } }
    ) | null } | null };

export type DeleteDocumentVariantMutationVariables = Exact<{
  variantId: Scalars['UUID']['input'];
}>;


export type DeleteDocumentVariantMutation = { __typename?: 'Mutation', deleteDocumentVariant?: { __typename?: 'DeleteDocumentVariantPayload', clientMutationId?: string | null } | null };

export type QueueVariantUnpublishMutationVariables = Exact<{
  variantId: Scalars['UUID']['input'];
}>;


export type QueueVariantUnpublishMutation = { __typename?: 'Mutation', queueVariantUnpublish?: { __typename?: 'QueueVariantUnpublishPayload', result?:
      | { __typename?: 'PublishOperationAdd', rowId: string }
      | { __typename?: 'PublishOperationDelete', rowId: string }
      | { __typename?: 'PublishOperationMove', rowId: string }
      | { __typename?: 'PublishOperationPublishContent', rowId: string }
      | { __typename?: 'PublishOperationRenameSlug', rowId: string }
      | { __typename?: 'PublishOperationUnpublish', rowId: string }
      | { __typename?: 'PublishOperationUpdateMetadata', rowId: string }
     | null } | null };

export type QueueVariantPublishContentMutationVariables = Exact<{
  variantId: Scalars['UUID']['input'];
}>;


export type QueueVariantPublishContentMutation = { __typename?: 'Mutation', queueVariantPublishContent?: { __typename?: 'QueueVariantPublishContentPayload', result?:
      | { __typename?: 'PublishOperationAdd', rowId: string }
      | { __typename?: 'PublishOperationDelete', rowId: string }
      | { __typename?: 'PublishOperationMove', rowId: string }
      | { __typename?: 'PublishOperationPublishContent', rowId: string }
      | { __typename?: 'PublishOperationRenameSlug', rowId: string }
      | { __typename?: 'PublishOperationUnpublish', rowId: string }
      | { __typename?: 'PublishOperationUpdateMetadata', rowId: string }
     | null } | null };

export type DocumentVariantChangedForDocumentSubscriptionVariables = Exact<{
  documentId: Scalars['UUID']['input'];
}>;


export type DocumentVariantChangedForDocumentSubscription = { __typename?: 'Subscription', documentVariantChangedForDocument?: { __typename?: 'DocumentVariantChangedPayload', event: string, id?: string | null, variant?: (
      { __typename?: 'DocumentVariant' }
      & { ' $fragmentRefs'?: { 'DocumentVariantFragment': DocumentVariantFragment } }
    ) | null } | null };

export type DocumentVariantChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type DocumentVariantChangedSubscription = { __typename?: 'Subscription', documentVariantChanged?: { __typename?: 'DocumentVariantChangedPayload', event: string, variant?: { __typename?: 'DocumentVariant', rowId: string, documentId: string } | null } | null };

type PublishOp_PublishOperationAdd_Fragment = { __typename?: 'PublishOperationAdd', rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, addedName: string, addedSlug?: string | null, addedNodeType: string, documentSource?:
    | { __typename: 'DocumentFolder', name: string, slug?: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug?: string | null, slugPath?: string | null, rowId: string }
   | null, symbolSource?:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationAdd_Fragment' };

type PublishOp_PublishOperationDelete_Fragment = { __typename?: 'PublishOperationDelete', previousSlugPath?: string | null, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, deletedNode?: { __typename?: 'PublishedTree', rowId: string, nodeType: DocumentTreeNodeType, name: string, slug?: string | null, slugPath?: string | null, documentId?: string | null } | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationDelete_Fragment' };

type PublishOp_PublishOperationMove_Fragment = { __typename?: 'PublishOperationMove', newParentId?: string | null, newOrderIndex: string, previousSlugPath?: string | null, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, documentSource?:
    | { __typename: 'DocumentFolder', name: string, slug?: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug?: string | null, slugPath?: string | null, rowId: string }
   | null, symbolSource?:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationMove_Fragment' };

type PublishOp_PublishOperationPublishContent_Fragment = { __typename?: 'PublishOperationPublishContent', rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, documentSource?:
    | { __typename: 'DocumentFolder', name: string, slug?: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug?: string | null, slugPath?: string | null, rowId: string }
   | null, symbolSource?:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null, variant?: { __typename?: 'DocumentVariant', rowId: string, displayName: string, startAt?: string | null, endAt?: string | null } | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationPublishContent_Fragment' };

type PublishOp_PublishOperationRenameSlug_Fragment = { __typename?: 'PublishOperationRenameSlug', newSlug: string, previousSlugPath?: string | null, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, documentSource?:
    | { __typename: 'DocumentFolder', name: string, slug?: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug?: string | null, slugPath?: string | null, rowId: string }
   | null, symbolSource?:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationRenameSlug_Fragment' };

type PublishOp_PublishOperationUnpublish_Fragment = { __typename?: 'PublishOperationUnpublish', rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, documentSource?:
    | { __typename: 'DocumentFolder', name: string, slug?: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug?: string | null, slugPath?: string | null, rowId: string }
   | null, symbolSource?:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null, variant?: { __typename?: 'DocumentVariant', rowId: string, displayName: string, startAt?: string | null, endAt?: string | null } | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationUnpublish_Fragment' };

type PublishOp_PublishOperationUpdateMetadata_Fragment = { __typename?: 'PublishOperationUpdateMetadata', previousSlugPath?: string | null, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, updatedName: string, updatedType?: string | null, documentSource?:
    | { __typename: 'DocumentFolder', name: string, slug?: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug?: string | null, slugPath?: string | null, rowId: string }
   | null, symbolSource?:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationUpdateMetadata_Fragment' };

export type PublishOpFragment =
  | PublishOp_PublishOperationAdd_Fragment
  | PublishOp_PublishOperationDelete_Fragment
  | PublishOp_PublishOperationMove_Fragment
  | PublishOp_PublishOperationPublishContent_Fragment
  | PublishOp_PublishOperationRenameSlug_Fragment
  | PublishOp_PublishOperationUnpublish_Fragment
  | PublishOp_PublishOperationUpdateMetadata_Fragment
;

export type PublishWithOpsFragment = { __typename?: 'Publish', rowId: string, status: PublishStatus, comment?: string | null, submittedAt?: string | null, appliedAt?: string | null, errorReason?: string | null, createdAt: string, publishOperations: { __typename?: 'PublishOperationConnection', nodes: Array<
      | (
        { __typename?: 'PublishOperationAdd' }
        & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationAdd_Fragment': PublishOp_PublishOperationAdd_Fragment } }
      )
      | (
        { __typename?: 'PublishOperationDelete' }
        & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationDelete_Fragment': PublishOp_PublishOperationDelete_Fragment } }
      )
      | (
        { __typename?: 'PublishOperationMove' }
        & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationMove_Fragment': PublishOp_PublishOperationMove_Fragment } }
      )
      | (
        { __typename?: 'PublishOperationPublishContent' }
        & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationPublishContent_Fragment': PublishOp_PublishOperationPublishContent_Fragment } }
      )
      | (
        { __typename?: 'PublishOperationRenameSlug' }
        & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationRenameSlug_Fragment': PublishOp_PublishOperationRenameSlug_Fragment } }
      )
      | (
        { __typename?: 'PublishOperationUnpublish' }
        & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationUnpublish_Fragment': PublishOp_PublishOperationUnpublish_Fragment } }
      )
      | (
        { __typename?: 'PublishOperationUpdateMetadata' }
        & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationUpdateMetadata_Fragment': PublishOp_PublishOperationUpdateMetadata_Fragment } }
      )
     | null> } } & { ' $fragmentName'?: 'PublishWithOpsFragment' };

export type FetchPublishQueryVariables = Exact<{
  rowId: Scalars['UUID']['input'];
}>;


export type FetchPublishQuery = { __typename?: 'Query', publish?: (
    { __typename?: 'Publish' }
    & { ' $fragmentRefs'?: { 'PublishWithOpsFragment': PublishWithOpsFragment } }
  ) | null };

export type DraftPublishQueryVariables = Exact<{ [key: string]: never; }>;


export type DraftPublishQuery = { __typename?: 'Query', draftPublish?: (
    { __typename?: 'Publish' }
    & { ' $fragmentRefs'?: { 'PublishWithOpsFragment': PublishWithOpsFragment } }
  ) | null };

export type SubmitPublishUiMutationVariables = Exact<{
  publishId: Scalars['UUID']['input'];
  comment?: InputMaybe<Scalars['String']['input']>;
}>;


export type SubmitPublishUiMutation = { __typename?: 'Mutation', submitPublish?: { __typename?: 'SubmitPublishPayload', result?: (
      { __typename?: 'Publish' }
      & { ' $fragmentRefs'?: { 'PublishWithOpsFragment': PublishWithOpsFragment } }
    ) | null } | null };

export type CancelPublishUiMutationVariables = Exact<{
  publishId: Scalars['UUID']['input'];
}>;


export type CancelPublishUiMutation = { __typename?: 'Mutation', cancelPublish?: { __typename?: 'CancelPublishPayload', result?: (
      { __typename?: 'Publish' }
      & { ' $fragmentRefs'?: { 'PublishWithOpsFragment': PublishWithOpsFragment } }
    ) | null } | null };

export type PublishChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type PublishChangedSubscription = { __typename?: 'Subscription', publishChanged?: { __typename?: 'PublishChangedPayload', event: string, publish?: { __typename?: 'Publish', rowId: string, status: PublishStatus } | null } | null };

export type PublishOperationChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type PublishOperationChangedSubscription = { __typename?: 'Subscription', publishOperationChanged?: { __typename?: 'PublishOperationChangedPayload', event: string, operation?:
      | { __typename: 'PublishOperationAdd', rowId: string, publish?: (
          { __typename?: 'Publish', status: PublishStatus }
          & { ' $fragmentRefs'?: { 'PublishWithOpsFragment': PublishWithOpsFragment } }
        ) | null }
      | { __typename: 'PublishOperationDelete', rowId: string, publish?: (
          { __typename?: 'Publish', status: PublishStatus }
          & { ' $fragmentRefs'?: { 'PublishWithOpsFragment': PublishWithOpsFragment } }
        ) | null }
      | { __typename: 'PublishOperationMove', rowId: string, publish?: (
          { __typename?: 'Publish', status: PublishStatus }
          & { ' $fragmentRefs'?: { 'PublishWithOpsFragment': PublishWithOpsFragment } }
        ) | null }
      | { __typename: 'PublishOperationPublishContent', rowId: string, publish?: (
          { __typename?: 'Publish', status: PublishStatus }
          & { ' $fragmentRefs'?: { 'PublishWithOpsFragment': PublishWithOpsFragment } }
        ) | null }
      | { __typename: 'PublishOperationRenameSlug', rowId: string, publish?: (
          { __typename?: 'Publish', status: PublishStatus }
          & { ' $fragmentRefs'?: { 'PublishWithOpsFragment': PublishWithOpsFragment } }
        ) | null }
      | { __typename: 'PublishOperationUnpublish', rowId: string, publish?: (
          { __typename?: 'Publish', status: PublishStatus }
          & { ' $fragmentRefs'?: { 'PublishWithOpsFragment': PublishWithOpsFragment } }
        ) | null }
      | { __typename: 'PublishOperationUpdateMetadata', rowId: string, publish?: (
          { __typename?: 'Publish', status: PublishStatus }
          & { ' $fragmentRefs'?: { 'PublishWithOpsFragment': PublishWithOpsFragment } }
        ) | null }
     | null } | null };

type HydratedPublishOp_PublishOperationAdd_Fragment = { __typename: 'PublishOperationAdd', status: PublishOpStatus, tree: PublishTreeKind, documentSource?:
    | { __typename: 'DocumentFolder' }
    | { __typename: 'PageNode', slugPath?: string | null }
   | null } & { ' $fragmentName'?: 'HydratedPublishOp_PublishOperationAdd_Fragment' };

type HydratedPublishOp_PublishOperationDelete_Fragment = { __typename: 'PublishOperationDelete', status: PublishOpStatus, tree: PublishTreeKind, deletedNode?: { __typename?: 'PublishedTree', slugPath?: string | null } | null } & { ' $fragmentName'?: 'HydratedPublishOp_PublishOperationDelete_Fragment' };

type HydratedPublishOp_PublishOperationMove_Fragment = { __typename: 'PublishOperationMove', previousSlugPath?: string | null, status: PublishOpStatus, tree: PublishTreeKind, documentSource?:
    | { __typename: 'DocumentFolder' }
    | { __typename: 'PageNode', slugPath?: string | null }
   | null } & { ' $fragmentName'?: 'HydratedPublishOp_PublishOperationMove_Fragment' };

type HydratedPublishOp_PublishOperationPublishContent_Fragment = { __typename: 'PublishOperationPublishContent', status: PublishOpStatus, tree: PublishTreeKind, variant?: { __typename?: 'DocumentVariant', rowId: string, document?: { __typename?: 'Document', rowId: string, documentTrees: { __typename?: 'DocumentTreeConnection', nodes: Array<
          | { __typename?: 'DocumentFolder', slugPath?: string | null }
          | { __typename?: 'PageNode', slugPath?: string | null }
         | null> } } | null } | null } & { ' $fragmentName'?: 'HydratedPublishOp_PublishOperationPublishContent_Fragment' };

type HydratedPublishOp_PublishOperationRenameSlug_Fragment = { __typename: 'PublishOperationRenameSlug', previousSlugPath?: string | null, status: PublishOpStatus, tree: PublishTreeKind, documentSource?:
    | { __typename: 'DocumentFolder' }
    | { __typename: 'PageNode', slugPath?: string | null }
   | null } & { ' $fragmentName'?: 'HydratedPublishOp_PublishOperationRenameSlug_Fragment' };

type HydratedPublishOp_PublishOperationUnpublish_Fragment = { __typename: 'PublishOperationUnpublish', status: PublishOpStatus, tree: PublishTreeKind, variant?: { __typename?: 'DocumentVariant', rowId: string, document?: { __typename?: 'Document', rowId: string, documentTrees: { __typename?: 'DocumentTreeConnection', nodes: Array<
          | { __typename?: 'DocumentFolder', slugPath?: string | null }
          | { __typename?: 'PageNode', slugPath?: string | null }
         | null> } } | null } | null } & { ' $fragmentName'?: 'HydratedPublishOp_PublishOperationUnpublish_Fragment' };

type HydratedPublishOp_PublishOperationUpdateMetadata_Fragment = { __typename: 'PublishOperationUpdateMetadata', previousSlugPath?: string | null, status: PublishOpStatus, tree: PublishTreeKind, documentSource?:
    | { __typename: 'DocumentFolder' }
    | { __typename: 'PageNode', slugPath?: string | null }
   | null } & { ' $fragmentName'?: 'HydratedPublishOp_PublishOperationUpdateMetadata_Fragment' };

export type HydratedPublishOpFragment =
  | HydratedPublishOp_PublishOperationAdd_Fragment
  | HydratedPublishOp_PublishOperationDelete_Fragment
  | HydratedPublishOp_PublishOperationMove_Fragment
  | HydratedPublishOp_PublishOperationPublishContent_Fragment
  | HydratedPublishOp_PublishOperationRenameSlug_Fragment
  | HydratedPublishOp_PublishOperationUnpublish_Fragment
  | HydratedPublishOp_PublishOperationUpdateMetadata_Fragment
;

export type HydratePublishQueryVariables = Exact<{
  publishId: Scalars['UUID']['input'];
}>;


export type HydratePublishQuery = { __typename?: 'Query', publish?: { __typename?: 'Publish', rowId: string, status: PublishStatus, publishOperations: { __typename?: 'PublishOperationConnection', nodes: Array<
        | (
          { __typename?: 'PublishOperationAdd' }
          & { ' $fragmentRefs'?: { 'HydratedPublishOp_PublishOperationAdd_Fragment': HydratedPublishOp_PublishOperationAdd_Fragment } }
        )
        | (
          { __typename?: 'PublishOperationDelete' }
          & { ' $fragmentRefs'?: { 'HydratedPublishOp_PublishOperationDelete_Fragment': HydratedPublishOp_PublishOperationDelete_Fragment } }
        )
        | (
          { __typename?: 'PublishOperationMove' }
          & { ' $fragmentRefs'?: { 'HydratedPublishOp_PublishOperationMove_Fragment': HydratedPublishOp_PublishOperationMove_Fragment } }
        )
        | (
          { __typename?: 'PublishOperationPublishContent' }
          & { ' $fragmentRefs'?: { 'HydratedPublishOp_PublishOperationPublishContent_Fragment': HydratedPublishOp_PublishOperationPublishContent_Fragment } }
        )
        | (
          { __typename?: 'PublishOperationRenameSlug' }
          & { ' $fragmentRefs'?: { 'HydratedPublishOp_PublishOperationRenameSlug_Fragment': HydratedPublishOp_PublishOperationRenameSlug_Fragment } }
        )
        | (
          { __typename?: 'PublishOperationUnpublish' }
          & { ' $fragmentRefs'?: { 'HydratedPublishOp_PublishOperationUnpublish_Fragment': HydratedPublishOp_PublishOperationUnpublish_Fragment } }
        )
        | (
          { __typename?: 'PublishOperationUpdateMetadata' }
          & { ' $fragmentRefs'?: { 'HydratedPublishOp_PublishOperationUpdateMetadata_Fragment': HydratedPublishOp_PublishOperationUpdateMetadata_Fragment } }
        )
       | null> } } | null };

export type FetchedVariantFragment = { __typename?: 'DocumentVariant', rowId: string, documentId: string, displayName: string, startAt?: string | null, endAt?: string | null, publishedMetadata?: unknown | null } & { ' $fragmentName'?: 'FetchedVariantFragment' };

export type FetchPublishedPageBySlugQueryVariables = Exact<{
  slugPath: Scalars['String']['input'];
  at?: InputMaybe<Scalars['Datetime']['input']>;
}>;


export type FetchPublishedPageBySlugQuery = { __typename?: 'Query', resolvePublishedPage?: { __typename: 'PublishedTree', resolvedDocument?: unknown | null, inlinedSymbolIds: Array<string>, activeVariant?: (
      { __typename?: 'DocumentVariant' }
      & { ' $fragmentRefs'?: { 'FetchedVariantFragment': FetchedVariantFragment } }
    ) | null, breadcrumb: { __typename?: 'PublishedTreeConnection', nodes: Array<{ __typename?: 'PublishedTree', slugPath?: string | null } | null> } } | null };

export type FetchDraftPageBySlugQueryVariables = Exact<{
  slugPath: Scalars['String']['input'];
  variantId?: InputMaybe<Scalars['UUID']['input']>;
}>;


export type FetchDraftPageBySlugQuery = { __typename?: 'Query', resolvePage?:
    | { __typename: 'DocumentFolder' }
    | { __typename: 'PageNode', resolvedDocument?: unknown | null, inlinedSymbolIds: Array<string>, activeVariant?: (
        { __typename?: 'DocumentVariant' }
        & { ' $fragmentRefs'?: { 'FetchedVariantFragment': FetchedVariantFragment } }
      ) | null }
   | null };

export type FetchPublishedSymbolBySlugQueryVariables = Exact<{
  slugPath: Scalars['String']['input'];
  at?: InputMaybe<Scalars['Datetime']['input']>;
}>;


export type FetchPublishedSymbolBySlugQuery = { __typename?: 'Query', resolvePublishedSymbol?:
    | { __typename: 'Symbol', resolvedDocument?: unknown | null, inlinedSymbolIds: Array<string>, activeVariant?: (
        { __typename?: 'DocumentVariant' }
        & { ' $fragmentRefs'?: { 'FetchedVariantFragment': FetchedVariantFragment } }
      ) | null }
    | { __typename: 'SymbolFolder' }
   | null };

export type FetchDraftSymbolBySlugQueryVariables = Exact<{
  slugPath: Scalars['String']['input'];
  variantId?: InputMaybe<Scalars['UUID']['input']>;
}>;


export type FetchDraftSymbolBySlugQuery = { __typename?: 'Query', resolveSymbol?:
    | { __typename: 'Symbol', resolvedDocument?: unknown | null, inlinedSymbolIds: Array<string>, activeVariant?: (
        { __typename?: 'DocumentVariant' }
        & { ' $fragmentRefs'?: { 'FetchedVariantFragment': FetchedVariantFragment } }
      ) | null }
    | { __typename: 'SymbolFolder' }
   | null };

export type CreateSymbolMutationVariables = Exact<{
  symbolId: Scalars['UUID']['input'];
  data: Scalars['Base64EncodedBinary']['input'];
  name: Scalars['String']['input'];
  slug: Scalars['String']['input'];
  parentId?: InputMaybe<Scalars['UUID']['input']>;
}>;


export type CreateSymbolMutation = { __typename?: 'Mutation', createSymbolWithDocument?: { __typename?: 'CreateSymbolWithDocumentPayload', result?:
      | { __typename?: 'Symbol', documentId?: string | null, slug: string, rowId: string }
      | { __typename?: 'SymbolFolder', rowId: string }
     | null } | null };

export const DocumentTreeRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<DocumentTreeRowFragment, unknown>;
export const WorkspaceBreadcrumbDocumentFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"WorkspaceBreadcrumbDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<WorkspaceBreadcrumbDocumentFragment, unknown>;
export const DocumentVariantFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<DocumentVariantFragment, unknown>;
export const PublishOpFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishOp"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationAdd"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"addedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"addedSlug"},"name":{"kind":"Name","value":"slug"}},{"kind":"Field","alias":{"kind":"Name","value":"addedNodeType"},"name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationMove"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newParentId"}},{"kind":"Field","name":{"kind":"Name","value":"newOrderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationRenameSlug"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newSlug"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUpdateMetadata"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"updatedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"updatedType"},"name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationDelete"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletedNode"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationPublishContent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUnpublish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}}]}}]} as unknown as DocumentNode<PublishOpFragment, unknown>;
export const PublishWithOpsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishWithOps"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Publish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"appliedAt"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishOperations"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"EnumValue","value":"PRIMARY_KEY_ASC"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishOp"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishOp"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationAdd"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"addedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"addedSlug"},"name":{"kind":"Name","value":"slug"}},{"kind":"Field","alias":{"kind":"Name","value":"addedNodeType"},"name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationMove"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newParentId"}},{"kind":"Field","name":{"kind":"Name","value":"newOrderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationRenameSlug"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newSlug"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUpdateMetadata"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"updatedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"updatedType"},"name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationDelete"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletedNode"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationPublishContent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUnpublish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}}]}}]} as unknown as DocumentNode<PublishWithOpsFragment, unknown>;
export const HydratedPublishOpFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"HydratedPublishOp"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationAdd"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationMove"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationRenameSlug"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUpdateMetadata"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationDelete"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletedNode"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationPublishContent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentTrees"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}}]}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUnpublish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentTrees"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}}]}}]}}]}}]}}]} as unknown as DocumentNode<HydratedPublishOpFragment, unknown>;
export const FetchedVariantFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedMetadata"}}]}}]} as unknown as DocumentNode<FetchedVariantFragment, unknown>;
export const FetchDocumentTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchDocumentTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentTrees"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"WorkspaceBreadcrumbDocument"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"defaultVariant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"WorkspaceBreadcrumbDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchDocumentTreeNodeQuery, FetchDocumentTreeNodeQueryVariables>;
export const FetchSubtreeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchSubtree"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"fetchSubtree"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pRootId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchSubtreeQuery, FetchSubtreeQueryVariables>;
export const AddTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"type"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTreeNodeType"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"addTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pType"},"value":{"kind":"Variable","name":{"kind":"Name","value":"type"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDocumentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddTreeNodeMutation, AddTreeNodeMutationVariables>;
export const MoveTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"MoveTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"moveTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<MoveTreeNodeMutation, MoveTreeNodeMutationVariables>;
export const ReorderTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ReorderTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reorderTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}}]}}]}}]}}]} as unknown as DocumentNode<ReorderTreeNodeMutation, ReorderTreeNodeMutationVariables>;
export const DeleteTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteTreeNodeMutation, DeleteTreeNodeMutationVariables>;
export const CreateDocumentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateDocument"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Base64EncodedBinary"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createDocumentWithContent"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pRowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pData"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]}}]} as unknown as DocumentNode<CreateDocumentMutation, CreateDocumentMutationVariables>;
export const RenameTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RenameTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"renameTreeNodeName"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<RenameTreeNodeMutation, RenameTreeNodeMutationVariables>;
export const AddFolderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddFolder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"addTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"EnumValue","value":"folder"}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddFolderMutation, AddFolderMutationVariables>;
export const DocumentTreeChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"DocumentTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"row"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<DocumentTreeChangedSubscription, DocumentTreeChangedSubscriptionVariables>;
export const FetchDocumentVariantsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchDocumentVariants"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentVariants"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"documentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentVariant"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<FetchDocumentVariantsQuery, FetchDocumentVariantsQueryVariables>;
export const CreateDocumentVariantDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateDocumentVariant"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"displayName"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"startAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"endAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createDocumentVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pDocumentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDisplayName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"displayName"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pStartAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"startAt"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pEndAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"endAt"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentVariant"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<CreateDocumentVariantMutation, CreateDocumentVariantMutationVariables>;
export const UpdateDocumentVariantSettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateDocumentVariantSettings"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"displayName"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"startAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"endAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clearStart"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clearEnd"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateDocumentVariantSettings"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDisplayName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"displayName"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pStartAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"startAt"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pEndAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"endAt"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pClearStart"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clearStart"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pClearEnd"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clearEnd"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentVariant"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<UpdateDocumentVariantSettingsMutation, UpdateDocumentVariantSettingsMutationVariables>;
export const DeleteDocumentVariantDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteDocumentVariant"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteDocumentVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<DeleteDocumentVariantMutation, DeleteDocumentVariantMutationVariables>;
export const QueueVariantUnpublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"QueueVariantUnpublish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"queueVariantUnpublish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<QueueVariantUnpublishMutation, QueueVariantUnpublishMutationVariables>;
export const QueueVariantPublishContentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"QueueVariantPublishContent"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"queueVariantPublishContent"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<QueueVariantPublishContentMutation, QueueVariantPublishContentMutationVariables>;
export const DocumentVariantChangedForDocumentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"DocumentVariantChangedForDocument"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentVariantChangedForDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"documentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentVariant"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<DocumentVariantChangedForDocumentSubscription, DocumentVariantChangedForDocumentSubscriptionVariables>;
export const DocumentVariantChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"DocumentVariantChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentVariantChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]}}]} as unknown as DocumentNode<DocumentVariantChangedSubscription, DocumentVariantChangedSubscriptionVariables>;
export const FetchPublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchPublish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishWithOps"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishOp"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationAdd"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"addedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"addedSlug"},"name":{"kind":"Name","value":"slug"}},{"kind":"Field","alias":{"kind":"Name","value":"addedNodeType"},"name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationMove"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newParentId"}},{"kind":"Field","name":{"kind":"Name","value":"newOrderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationRenameSlug"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newSlug"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUpdateMetadata"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"updatedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"updatedType"},"name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationDelete"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletedNode"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationPublishContent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUnpublish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishWithOps"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Publish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"appliedAt"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishOperations"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"EnumValue","value":"PRIMARY_KEY_ASC"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishOp"}}]}}]}}]}}]} as unknown as DocumentNode<FetchPublishQuery, FetchPublishQueryVariables>;
export const DraftPublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"DraftPublish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"draftPublish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishWithOps"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishOp"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationAdd"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"addedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"addedSlug"},"name":{"kind":"Name","value":"slug"}},{"kind":"Field","alias":{"kind":"Name","value":"addedNodeType"},"name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationMove"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newParentId"}},{"kind":"Field","name":{"kind":"Name","value":"newOrderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationRenameSlug"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newSlug"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUpdateMetadata"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"updatedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"updatedType"},"name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationDelete"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletedNode"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationPublishContent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUnpublish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishWithOps"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Publish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"appliedAt"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishOperations"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"EnumValue","value":"PRIMARY_KEY_ASC"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishOp"}}]}}]}}]}}]} as unknown as DocumentNode<DraftPublishQuery, DraftPublishQueryVariables>;
export const SubmitPublishUiDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SubmitPublishUI"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"comment"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"submitPublish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pPublishId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pComment"},"value":{"kind":"Variable","name":{"kind":"Name","value":"comment"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishWithOps"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishOp"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationAdd"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"addedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"addedSlug"},"name":{"kind":"Name","value":"slug"}},{"kind":"Field","alias":{"kind":"Name","value":"addedNodeType"},"name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationMove"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newParentId"}},{"kind":"Field","name":{"kind":"Name","value":"newOrderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationRenameSlug"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newSlug"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUpdateMetadata"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"updatedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"updatedType"},"name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationDelete"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletedNode"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationPublishContent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUnpublish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishWithOps"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Publish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"appliedAt"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishOperations"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"EnumValue","value":"PRIMARY_KEY_ASC"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishOp"}}]}}]}}]}}]} as unknown as DocumentNode<SubmitPublishUiMutation, SubmitPublishUiMutationVariables>;
export const CancelPublishUiDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CancelPublishUI"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"cancelPublish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pPublishId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishWithOps"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishOp"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationAdd"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"addedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"addedSlug"},"name":{"kind":"Name","value":"slug"}},{"kind":"Field","alias":{"kind":"Name","value":"addedNodeType"},"name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationMove"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newParentId"}},{"kind":"Field","name":{"kind":"Name","value":"newOrderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationRenameSlug"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newSlug"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUpdateMetadata"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"updatedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"updatedType"},"name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationDelete"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletedNode"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationPublishContent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUnpublish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishWithOps"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Publish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"appliedAt"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishOperations"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"EnumValue","value":"PRIMARY_KEY_ASC"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishOp"}}]}}]}}]}}]} as unknown as DocumentNode<CancelPublishUiMutation, CancelPublishUiMutationVariables>;
export const PublishChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"PublishChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"publish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]}}]} as unknown as DocumentNode<PublishChangedSubscription, PublishChangedSubscriptionVariables>;
export const PublishOperationChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"PublishOperationChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishOperationChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"operation"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"publish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishWithOps"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishOp"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationAdd"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"addedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"addedSlug"},"name":{"kind":"Name","value":"slug"}},{"kind":"Field","alias":{"kind":"Name","value":"addedNodeType"},"name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationMove"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newParentId"}},{"kind":"Field","name":{"kind":"Name","value":"newOrderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationRenameSlug"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newSlug"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUpdateMetadata"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"updatedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"updatedType"},"name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationDelete"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletedNode"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationPublishContent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUnpublish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishWithOps"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Publish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"appliedAt"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishOperations"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"EnumValue","value":"PRIMARY_KEY_ASC"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishOp"}}]}}]}}]}}]} as unknown as DocumentNode<PublishOperationChangedSubscription, PublishOperationChangedSubscriptionVariables>;
export const HydratePublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"HydratePublish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"publishOperations"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"status"},"value":{"kind":"EnumValue","value":"applied"}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"HydratedPublishOp"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"HydratedPublishOp"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationAdd"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationMove"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationRenameSlug"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUpdateMetadata"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"previousSlugPath"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationDelete"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletedNode"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationPublishContent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentTrees"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}}]}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUnpublish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentTrees"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}}]}}]}}]}}]}}]} as unknown as DocumentNode<HydratePublishQuery, HydratePublishQueryVariables>;
export const FetchPublishedPageBySlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchPublishedPageBySlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"at"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvePublishedPage"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"slugPath"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}}},{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}]},{"kind":"Field","name":{"kind":"Name","value":"inlinedSymbolIds"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}]},{"kind":"Field","name":{"kind":"Name","value":"activeVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"FetchedVariant"}}]}},{"kind":"Field","name":{"kind":"Name","value":"breadcrumb"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedMetadata"}}]}}]} as unknown as DocumentNode<FetchPublishedPageBySlugQuery, FetchPublishedPageBySlugQueryVariables>;
export const FetchDraftPageBySlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchDraftPageBySlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvePage"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"slugPath"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}}},{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]},{"kind":"Field","name":{"kind":"Name","value":"inlinedSymbolIds"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]},{"kind":"Field","name":{"kind":"Name","value":"activeVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"FetchedVariant"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedMetadata"}}]}}]} as unknown as DocumentNode<FetchDraftPageBySlugQuery, FetchDraftPageBySlugQueryVariables>;
export const FetchPublishedSymbolBySlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchPublishedSymbolBySlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"at"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvePublishedSymbol"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"slugPath"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}}},{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}]},{"kind":"Field","name":{"kind":"Name","value":"inlinedSymbolIds"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}]},{"kind":"Field","name":{"kind":"Name","value":"activeVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"FetchedVariant"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedMetadata"}}]}}]} as unknown as DocumentNode<FetchPublishedSymbolBySlugQuery, FetchPublishedSymbolBySlugQueryVariables>;
export const FetchDraftSymbolBySlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchDraftSymbolBySlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolveSymbol"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"slugPath"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}}},{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]},{"kind":"Field","name":{"kind":"Name","value":"inlinedSymbolIds"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]},{"kind":"Field","name":{"kind":"Name","value":"activeVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"FetchedVariant"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedMetadata"}}]}}]} as unknown as DocumentNode<FetchDraftSymbolBySlugQuery, FetchDraftSymbolBySlugQueryVariables>;
export const CreateSymbolDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateSymbol"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"symbolId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Base64EncodedBinary"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createSymbolWithDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pSymbolId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"symbolId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pData"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}}]}}]}}]}}]} as unknown as DocumentNode<CreateSymbolMutation, CreateSymbolMutationVariables>;
/* eslint-disable */
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core'
export type Maybe<T> = T | null
export type InputMaybe<T> = T | null | undefined
export type Exact<T extends { [key: string]: unknown }> = {
  [K in keyof T]: T[K]
}
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & {
  [SubKey in K]?: Maybe<T[SubKey]>
}
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & {
  [SubKey in K]: Maybe<T[SubKey]>
}
export type MakeEmpty<
  T extends { [key: string]: unknown },
  K extends keyof T,
> = { [_ in K]?: never }
export type Incremental<T> =
  | T
  | {
      [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never
    }
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string }
  String: { input: string; output: string }
  Boolean: { input: boolean; output: boolean }
  Int: { input: number; output: number }
  Float: { input: number; output: number }
  /** Binary data encoded using Base64 */
  Base64EncodedBinary: { input: string; output: string }
  /** A location in a connection that can be used for resuming pagination. */
  Cursor: { input: string; output: string }
  /**
   * A point in time as described by the [ISO
   * 8601](https://en.wikipedia.org/wiki/ISO_8601) and, if it has a timezone, [RFC
   * 3339](https://datatracker.ietf.org/doc/html/rfc3339) standards. Input values
   * that do not conform to both ISO 8601 and RFC 3339 may be coerced, which may lead
   * to unexpected results.
   */
  Datetime: { input: string; output: string }
  /** Represents JSON values as specified by [ECMA-404](http://www.ecma-international.org/publications/files/ECMA-ST/ECMA-404.pdf). */
  JSON: { input: unknown; output: unknown }
  /** Represents an `ltree` hierarchical label tree as outlined in https://www.postgresql.org/docs/current/ltree.html */
  LTree: { input: string; output: string }
  /** A universally unique identifier as defined by [RFC 4122](https://tools.ietf.org/html/rfc4122). */
  UUID: { input: string; output: string }
}

/** All input for the `addSymbolNode` mutation. */
export type AddSymbolNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>
  pMetadata?: InputMaybe<Scalars['JSON']['input']>
  pNodeType?: InputMaybe<Scalars['String']['input']>
  pOrderIndex?: InputMaybe<Scalars['String']['input']>
  pParentId?: InputMaybe<Scalars['UUID']['input']>
  pSlug?: InputMaybe<Scalars['String']['input']>
}

/** The output of our `addSymbolNode` mutation. */
export type AddSymbolNodePayload = {
  __typename?: 'AddSymbolNodePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<SymbolTree>
  /** An edge for our `SymbolTree`. May be used by Relay 1. */
  symbolTreeEdge?: Maybe<SymbolTreeEdge>
}

/** The output of our `addSymbolNode` mutation. */
export type AddSymbolNodePayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>
}

/** All input for the `addTemplateNode` mutation. */
export type AddTemplateNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>
  pMetadata?: InputMaybe<Scalars['JSON']['input']>
  pNodeType?: InputMaybe<Scalars['String']['input']>
  pOrderIndex?: InputMaybe<Scalars['String']['input']>
  pParentId?: InputMaybe<Scalars['UUID']['input']>
  pSlug?: InputMaybe<Scalars['String']['input']>
}

/** The output of our `addTemplateNode` mutation. */
export type AddTemplateNodePayload = {
  __typename?: 'AddTemplateNodePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<TemplateTree>
  /** An edge for our `TemplateTree`. May be used by Relay 1. */
  templateTreeEdge?: Maybe<TemplateTreeEdge>
}

/** The output of our `addTemplateNode` mutation. */
export type AddTemplateNodePayloadTemplateTreeEdgeArgs = {
  orderBy?: Array<TemplateTreeOrderBy>
}

/** All input for the `addTreeNode` mutation. */
export type AddTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>
  pMetadata?: InputMaybe<Scalars['JSON']['input']>
  pOrderIndex?: InputMaybe<Scalars['String']['input']>
  pParentId?: InputMaybe<Scalars['UUID']['input']>
  pSlug?: InputMaybe<Scalars['String']['input']>
}

/** The output of our `addTreeNode` mutation. */
export type AddTreeNodePayload = {
  __typename?: 'AddTreeNodePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** An edge for our `DocumentTree`. May be used by Relay 1. */
  documentTreeEdge?: Maybe<DocumentTreeEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<DocumentTree>
}

/** The output of our `addTreeNode` mutation. */
export type AddTreeNodePayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>
}

export enum AuditAction {
  DocumentPublished = 'DOCUMENT_PUBLISHED',
  DocumentScheduled = 'DOCUMENT_SCHEDULED',
  DocumentUnpublished = 'DOCUMENT_UNPUBLISHED',
  PageCreated = 'PAGE_CREATED',
  PageDeleted = 'PAGE_DELETED',
  PageMoved = 'PAGE_MOVED',
  PageUpdated = 'PAGE_UPDATED',
  SymbolCreated = 'SYMBOL_CREATED',
  SymbolDeleted = 'SYMBOL_DELETED',
  SymbolMoved = 'SYMBOL_MOVED',
  SymbolUpdated = 'SYMBOL_UPDATED',
  TemplateCreated = 'TEMPLATE_CREATED',
  TemplateDeleted = 'TEMPLATE_DELETED',
  TemplateMoved = 'TEMPLATE_MOVED',
  TemplateUpdated = 'TEMPLATE_UPDATED',
}

/** Detail data for document publish audit entries. */
export type AuditDocumentDetail = AuditLog &
  Node & {
    __typename?: 'AuditDocumentDetail'
    /** The action that was performed. */
    action: AuditAction
    createdAt: Scalars['Datetime']['output']
    documentId?: Maybe<Scalars['UUID']['output']>
    /** The ID of the affected entity. */
    entityId: Scalars['UUID']['output']
    /** The type of entity that was affected. */
    entityType: AuditEntityType
    /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
    id: Scalars['ID']['output']
    publishAction?: Maybe<Scalars['String']['output']>
    rowId: Scalars['UUID']['output']
    status?: Maybe<Scalars['String']['output']>
    /** The user who performed the action. Null for system actions. */
    userId?: Maybe<Scalars['String']['output']>
  }

/**
 * A condition to be used against `AuditDocumentDetail` object types. All fields
 * are tested for equality and combined with a logical ‘and.’
 */
export type AuditDocumentDetailCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>
  /** Checks for equality with the object’s `entityId` field. */
  entityId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `entityType` field. */
  entityType?: InputMaybe<AuditEntityType>
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `userId` field. */
  userId?: InputMaybe<Scalars['String']['input']>
}

/** A connection to a list of `AuditDocumentDetail` values. */
export type AuditDocumentDetailConnection = {
  __typename?: 'AuditDocumentDetailConnection'
  /** A list of edges which contains the `AuditDocumentDetail` and cursor to aid in pagination. */
  edges: Array<Maybe<AuditDocumentDetailEdge>>
  /** A list of `AuditDocumentDetail` objects. */
  nodes: Array<Maybe<AuditDocumentDetail>>
  /** Information to aid in pagination. */
  pageInfo: PageInfo
  /** The count of *all* `AuditDocumentDetail` you could get from the connection. */
  totalCount: Scalars['Int']['output']
}

/** A `AuditDocumentDetail` edge in the connection. */
export type AuditDocumentDetailEdge = {
  __typename?: 'AuditDocumentDetailEdge'
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>
  /** The `AuditDocumentDetail` at the end of the edge. */
  node?: Maybe<AuditDocumentDetail>
}

/** Methods to use when ordering `AuditDocumentDetail`. */
export enum AuditDocumentDetailOrderBy {
  CreatedAtAsc = 'CREATED_AT_ASC',
  CreatedAtDesc = 'CREATED_AT_DESC',
  EntityIdAsc = 'ENTITY_ID_ASC',
  EntityIdDesc = 'ENTITY_ID_DESC',
  Natural = 'NATURAL',
  PrimaryKeyAsc = 'PRIMARY_KEY_ASC',
  PrimaryKeyDesc = 'PRIMARY_KEY_DESC',
  RowIdAsc = 'ROW_ID_ASC',
  RowIdDesc = 'ROW_ID_DESC',
  UserIdAsc = 'USER_ID_ASC',
  UserIdDesc = 'USER_ID_DESC',
}

export enum AuditEntityType {
  Document = 'document',
  Page = 'page',
  Symbol = 'symbol',
  Template = 'template',
}

/** Audit trail for all content management operations. */
export type AuditLog = {
  /** The action that was performed. */
  action: AuditAction
  createdAt: Scalars['Datetime']['output']
  /** The ID of the affected entity. */
  entityId: Scalars['UUID']['output']
  /** The type of entity that was affected. */
  entityType: AuditEntityType
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output']
  rowId: Scalars['UUID']['output']
  /** The user who performed the action. Null for system actions. */
  userId?: Maybe<Scalars['String']['output']>
}

/**
 * A condition to be used against `AuditLog` object types. All fields are tested
 * for equality and combined with a logical ‘and.’
 */
export type AuditLogCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>
  /** Checks for equality with the object’s `entityId` field. */
  entityId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `entityType` field. */
  entityType?: InputMaybe<AuditEntityType>
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `userId` field. */
  userId?: InputMaybe<Scalars['String']['input']>
}

/** A connection to a list of `AuditLog` values. */
export type AuditLogConnection = {
  __typename?: 'AuditLogConnection'
  /** A list of edges which contains the `AuditLog` and cursor to aid in pagination. */
  edges: Array<Maybe<AuditLogEdge>>
  /** A list of `AuditLog` objects. */
  nodes: Array<Maybe<AuditLog>>
  /** Information to aid in pagination. */
  pageInfo: PageInfo
  /** The count of *all* `AuditLog` you could get from the connection. */
  totalCount: Scalars['Int']['output']
}

/** A `AuditLog` edge in the connection. */
export type AuditLogEdge = {
  __typename?: 'AuditLogEdge'
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>
  /** The `AuditLog` at the end of the edge. */
  node?: Maybe<AuditLog>
}

/** Methods to use when ordering `AuditLog`. */
export enum AuditLogOrderBy {
  CreatedAtAsc = 'CREATED_AT_ASC',
  CreatedAtDesc = 'CREATED_AT_DESC',
  EntityIdAsc = 'ENTITY_ID_ASC',
  EntityIdDesc = 'ENTITY_ID_DESC',
  Natural = 'NATURAL',
  PrimaryKeyAsc = 'PRIMARY_KEY_ASC',
  PrimaryKeyDesc = 'PRIMARY_KEY_DESC',
  RowIdAsc = 'ROW_ID_ASC',
  RowIdDesc = 'ROW_ID_DESC',
  UserIdAsc = 'USER_ID_ASC',
  UserIdDesc = 'USER_ID_DESC',
}

/** Detail data for page audit entries. */
export type AuditPageDetail = AuditLog &
  Node & {
    __typename?: 'AuditPageDetail'
    /** The action that was performed. */
    action: AuditAction
    createdAt: Scalars['Datetime']['output']
    /** The ID of the affected entity. */
    entityId: Scalars['UUID']['output']
    /** The type of entity that was affected. */
    entityType: AuditEntityType
    /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
    id: Scalars['ID']['output']
    metadata?: Maybe<Scalars['JSON']['output']>
    oldParentId?: Maybe<Scalars['UUID']['output']>
    oldSlug?: Maybe<Scalars['String']['output']>
    oldSlugPath?: Maybe<Scalars['String']['output']>
    parentId?: Maybe<Scalars['UUID']['output']>
    rowId: Scalars['UUID']['output']
    slug?: Maybe<Scalars['String']['output']>
    slugPath?: Maybe<Scalars['String']['output']>
    /** The user who performed the action. Null for system actions. */
    userId?: Maybe<Scalars['String']['output']>
  }

/**
 * A condition to be used against `AuditPageDetail` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type AuditPageDetailCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>
  /** Checks for equality with the object’s `entityId` field. */
  entityId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `entityType` field. */
  entityType?: InputMaybe<AuditEntityType>
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `userId` field. */
  userId?: InputMaybe<Scalars['String']['input']>
}

/** A connection to a list of `AuditPageDetail` values. */
export type AuditPageDetailConnection = {
  __typename?: 'AuditPageDetailConnection'
  /** A list of edges which contains the `AuditPageDetail` and cursor to aid in pagination. */
  edges: Array<Maybe<AuditPageDetailEdge>>
  /** A list of `AuditPageDetail` objects. */
  nodes: Array<Maybe<AuditPageDetail>>
  /** Information to aid in pagination. */
  pageInfo: PageInfo
  /** The count of *all* `AuditPageDetail` you could get from the connection. */
  totalCount: Scalars['Int']['output']
}

/** A `AuditPageDetail` edge in the connection. */
export type AuditPageDetailEdge = {
  __typename?: 'AuditPageDetailEdge'
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>
  /** The `AuditPageDetail` at the end of the edge. */
  node?: Maybe<AuditPageDetail>
}

/** Methods to use when ordering `AuditPageDetail`. */
export enum AuditPageDetailOrderBy {
  CreatedAtAsc = 'CREATED_AT_ASC',
  CreatedAtDesc = 'CREATED_AT_DESC',
  EntityIdAsc = 'ENTITY_ID_ASC',
  EntityIdDesc = 'ENTITY_ID_DESC',
  Natural = 'NATURAL',
  PrimaryKeyAsc = 'PRIMARY_KEY_ASC',
  PrimaryKeyDesc = 'PRIMARY_KEY_DESC',
  RowIdAsc = 'ROW_ID_ASC',
  RowIdDesc = 'ROW_ID_DESC',
  UserIdAsc = 'USER_ID_ASC',
  UserIdDesc = 'USER_ID_DESC',
}

/** Detail data for symbol audit entries. */
export type AuditSymbolDetail = AuditLog &
  Node & {
    __typename?: 'AuditSymbolDetail'
    /** The action that was performed. */
    action: AuditAction
    createdAt: Scalars['Datetime']['output']
    documentId?: Maybe<Scalars['UUID']['output']>
    /** The ID of the affected entity. */
    entityId: Scalars['UUID']['output']
    /** The type of entity that was affected. */
    entityType: AuditEntityType
    /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
    id: Scalars['ID']['output']
    metadata?: Maybe<Scalars['JSON']['output']>
    nodeType?: Maybe<Scalars['String']['output']>
    oldParentId?: Maybe<Scalars['UUID']['output']>
    oldSlug?: Maybe<Scalars['String']['output']>
    oldSlugPath?: Maybe<Scalars['String']['output']>
    parentId?: Maybe<Scalars['UUID']['output']>
    rowId: Scalars['UUID']['output']
    slug?: Maybe<Scalars['String']['output']>
    slugPath?: Maybe<Scalars['String']['output']>
    /** The user who performed the action. Null for system actions. */
    userId?: Maybe<Scalars['String']['output']>
  }

/**
 * A condition to be used against `AuditSymbolDetail` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type AuditSymbolDetailCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>
  /** Checks for equality with the object’s `entityId` field. */
  entityId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `entityType` field. */
  entityType?: InputMaybe<AuditEntityType>
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `userId` field. */
  userId?: InputMaybe<Scalars['String']['input']>
}

/** A connection to a list of `AuditSymbolDetail` values. */
export type AuditSymbolDetailConnection = {
  __typename?: 'AuditSymbolDetailConnection'
  /** A list of edges which contains the `AuditSymbolDetail` and cursor to aid in pagination. */
  edges: Array<Maybe<AuditSymbolDetailEdge>>
  /** A list of `AuditSymbolDetail` objects. */
  nodes: Array<Maybe<AuditSymbolDetail>>
  /** Information to aid in pagination. */
  pageInfo: PageInfo
  /** The count of *all* `AuditSymbolDetail` you could get from the connection. */
  totalCount: Scalars['Int']['output']
}

/** A `AuditSymbolDetail` edge in the connection. */
export type AuditSymbolDetailEdge = {
  __typename?: 'AuditSymbolDetailEdge'
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>
  /** The `AuditSymbolDetail` at the end of the edge. */
  node?: Maybe<AuditSymbolDetail>
}

/** Methods to use when ordering `AuditSymbolDetail`. */
export enum AuditSymbolDetailOrderBy {
  CreatedAtAsc = 'CREATED_AT_ASC',
  CreatedAtDesc = 'CREATED_AT_DESC',
  EntityIdAsc = 'ENTITY_ID_ASC',
  EntityIdDesc = 'ENTITY_ID_DESC',
  Natural = 'NATURAL',
  PrimaryKeyAsc = 'PRIMARY_KEY_ASC',
  PrimaryKeyDesc = 'PRIMARY_KEY_DESC',
  RowIdAsc = 'ROW_ID_ASC',
  RowIdDesc = 'ROW_ID_DESC',
  UserIdAsc = 'USER_ID_ASC',
  UserIdDesc = 'USER_ID_DESC',
}

/** Detail data for template audit entries. */
export type AuditTemplateDetail = AuditLog &
  Node & {
    __typename?: 'AuditTemplateDetail'
    /** The action that was performed. */
    action: AuditAction
    createdAt: Scalars['Datetime']['output']
    documentId?: Maybe<Scalars['UUID']['output']>
    /** The ID of the affected entity. */
    entityId: Scalars['UUID']['output']
    /** The type of entity that was affected. */
    entityType: AuditEntityType
    /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
    id: Scalars['ID']['output']
    metadata?: Maybe<Scalars['JSON']['output']>
    nodeType?: Maybe<Scalars['String']['output']>
    oldParentId?: Maybe<Scalars['UUID']['output']>
    oldSlug?: Maybe<Scalars['String']['output']>
    oldSlugPath?: Maybe<Scalars['String']['output']>
    parentId?: Maybe<Scalars['UUID']['output']>
    rowId: Scalars['UUID']['output']
    slug?: Maybe<Scalars['String']['output']>
    slugPath?: Maybe<Scalars['String']['output']>
    /** The user who performed the action. Null for system actions. */
    userId?: Maybe<Scalars['String']['output']>
  }

/**
 * A condition to be used against `AuditTemplateDetail` object types. All fields
 * are tested for equality and combined with a logical ‘and.’
 */
export type AuditTemplateDetailCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>
  /** Checks for equality with the object’s `entityId` field. */
  entityId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `entityType` field. */
  entityType?: InputMaybe<AuditEntityType>
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `userId` field. */
  userId?: InputMaybe<Scalars['String']['input']>
}

/** A connection to a list of `AuditTemplateDetail` values. */
export type AuditTemplateDetailConnection = {
  __typename?: 'AuditTemplateDetailConnection'
  /** A list of edges which contains the `AuditTemplateDetail` and cursor to aid in pagination. */
  edges: Array<Maybe<AuditTemplateDetailEdge>>
  /** A list of `AuditTemplateDetail` objects. */
  nodes: Array<Maybe<AuditTemplateDetail>>
  /** Information to aid in pagination. */
  pageInfo: PageInfo
  /** The count of *all* `AuditTemplateDetail` you could get from the connection. */
  totalCount: Scalars['Int']['output']
}

/** A `AuditTemplateDetail` edge in the connection. */
export type AuditTemplateDetailEdge = {
  __typename?: 'AuditTemplateDetailEdge'
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>
  /** The `AuditTemplateDetail` at the end of the edge. */
  node?: Maybe<AuditTemplateDetail>
}

/** Methods to use when ordering `AuditTemplateDetail`. */
export enum AuditTemplateDetailOrderBy {
  CreatedAtAsc = 'CREATED_AT_ASC',
  CreatedAtDesc = 'CREATED_AT_DESC',
  EntityIdAsc = 'ENTITY_ID_ASC',
  EntityIdDesc = 'ENTITY_ID_DESC',
  Natural = 'NATURAL',
  PrimaryKeyAsc = 'PRIMARY_KEY_ASC',
  PrimaryKeyDesc = 'PRIMARY_KEY_DESC',
  RowIdAsc = 'ROW_ID_ASC',
  RowIdDesc = 'ROW_ID_DESC',
  UserIdAsc = 'USER_ID_ASC',
  UserIdDesc = 'USER_ID_DESC',
}

/** All input for the create `Document` mutation. */
export type CreateDocumentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** The `Document` to be created by this mutation. */
  document: DocumentInput
}

/** All input for the create `DocumentLink` mutation. */
export type CreateDocumentLinkInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** The `DocumentLink` to be created by this mutation. */
  documentLink: DocumentLinkInput
}

/** The output of our create `DocumentLink` mutation. */
export type CreateDocumentLinkPayload = {
  __typename?: 'CreateDocumentLinkPayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** The `DocumentLink` that was created by this mutation. */
  documentLink?: Maybe<DocumentLink>
  /** An edge for our `DocumentLink`. May be used by Relay 1. */
  documentLinkEdge?: Maybe<DocumentLinkEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
}

/** The output of our create `DocumentLink` mutation. */
export type CreateDocumentLinkPayloadDocumentLinkEdgeArgs = {
  orderBy?: Array<DocumentLinkOrderBy>
}

/** The output of our create `Document` mutation. */
export type CreateDocumentPayload = {
  __typename?: 'CreateDocumentPayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** The `Document` that was created by this mutation. */
  document?: Maybe<Document>
  /** An edge for our `Document`. May be used by Relay 1. */
  documentEdge?: Maybe<DocumentEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
}

/** The output of our create `Document` mutation. */
export type CreateDocumentPayloadDocumentEdgeArgs = {
  orderBy?: Array<DocumentOrderBy>
}

/** All input for the create `DocumentTree` mutation. */
export type CreateDocumentTreeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** The `DocumentTree` to be created by this mutation. */
  documentTree: DocumentTreeInput
}

/** The output of our create `DocumentTree` mutation. */
export type CreateDocumentTreePayload = {
  __typename?: 'CreateDocumentTreePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** The `DocumentTree` that was created by this mutation. */
  documentTree?: Maybe<DocumentTree>
  /** An edge for our `DocumentTree`. May be used by Relay 1. */
  documentTreeEdge?: Maybe<DocumentTreeEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
}

/** The output of our create `DocumentTree` mutation. */
export type CreateDocumentTreePayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>
}

/** All input for the `deleteDocumentById` mutation. */
export type DeleteDocumentByIdInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** The globally unique `ID` which will identify a single `Document` to be deleted. */
  id: Scalars['ID']['input']
}

/** All input for the `deleteDocument` mutation. */
export type DeleteDocumentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  rowId: Scalars['UUID']['input']
}

/** All input for the `deleteDocumentLinkById` mutation. */
export type DeleteDocumentLinkByIdInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** The globally unique `ID` which will identify a single `DocumentLink` to be deleted. */
  id: Scalars['ID']['input']
}

/** All input for the `deleteDocumentLink` mutation. */
export type DeleteDocumentLinkInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** The document containing the $symbol-ref. */
  documentId: Scalars['UUID']['input']
  /** The referenced symbol document. */
  linkedId: Scalars['UUID']['input']
}

/** The output of our delete `DocumentLink` mutation. */
export type DeleteDocumentLinkPayload = {
  __typename?: 'DeleteDocumentLinkPayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  deletedDocumentLinkId?: Maybe<Scalars['ID']['output']>
  /** The `DocumentLink` that was deleted by this mutation. */
  documentLink?: Maybe<DocumentLink>
  /** An edge for our `DocumentLink`. May be used by Relay 1. */
  documentLinkEdge?: Maybe<DocumentLinkEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
}

/** The output of our delete `DocumentLink` mutation. */
export type DeleteDocumentLinkPayloadDocumentLinkEdgeArgs = {
  orderBy?: Array<DocumentLinkOrderBy>
}

/** The output of our delete `Document` mutation. */
export type DeleteDocumentPayload = {
  __typename?: 'DeleteDocumentPayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  deletedDocumentId?: Maybe<Scalars['ID']['output']>
  /** The `Document` that was deleted by this mutation. */
  document?: Maybe<Document>
  /** An edge for our `Document`. May be used by Relay 1. */
  documentEdge?: Maybe<DocumentEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
}

/** The output of our delete `Document` mutation. */
export type DeleteDocumentPayloadDocumentEdgeArgs = {
  orderBy?: Array<DocumentOrderBy>
}

/** All input for the `deleteDocumentTreeById` mutation. */
export type DeleteDocumentTreeByIdInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** The globally unique `ID` which will identify a single `DocumentTree` to be deleted. */
  id: Scalars['ID']['input']
}

/** All input for the `deleteDocumentTreeByParentIdAndSlug` mutation. */
export type DeleteDocumentTreeByParentIdAndSlugInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** Reference to the parent node. Null for root-level nodes. */
  parentId: Scalars['UUID']['input']
  /** URL-friendly identifier, unique among siblings (e.g. `about-us`). */
  slug: Scalars['String']['input']
}

/** All input for the `deleteDocumentTree` mutation. */
export type DeleteDocumentTreeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** Unique identifier for the tree node. */
  rowId: Scalars['UUID']['input']
}

/** The output of our delete `DocumentTree` mutation. */
export type DeleteDocumentTreePayload = {
  __typename?: 'DeleteDocumentTreePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  deletedDocumentTreeId?: Maybe<Scalars['ID']['output']>
  /** The `DocumentTree` that was deleted by this mutation. */
  documentTree?: Maybe<DocumentTree>
  /** An edge for our `DocumentTree`. May be used by Relay 1. */
  documentTreeEdge?: Maybe<DocumentTreeEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
}

/** The output of our delete `DocumentTree` mutation. */
export type DeleteDocumentTreePayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>
}

/** All input for the `deleteSymbolNode` mutation. */
export type DeleteSymbolNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pNodeId: Scalars['UUID']['input']
}

/** The output of our `deleteSymbolNode` mutation. */
export type DeleteSymbolNodePayload = {
  __typename?: 'DeleteSymbolNodePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<Scalars['UUID']['output']>
}

/** All input for the `deleteTemplateNode` mutation. */
export type DeleteTemplateNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pNodeId: Scalars['UUID']['input']
}

/** The output of our `deleteTemplateNode` mutation. */
export type DeleteTemplateNodePayload = {
  __typename?: 'DeleteTemplateNodePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<Scalars['UUID']['output']>
}

/** All input for the `deleteTreeNode` mutation. */
export type DeleteTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pNodeId: Scalars['UUID']['input']
}

/** The output of our `deleteTreeNode` mutation. */
export type DeleteTreeNodePayload = {
  __typename?: 'DeleteTreeNodePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<Scalars['UUID']['output']>
}

/** A collaborative document storing its state as a binary Yjs CRDT snapshot with publishing support. */
export type Document = Node & {
  __typename?: 'Document'
  createdAt: Scalars['Datetime']['output']
  /** Binary Yjs document state, synced via Hocuspocus. */
  data: Scalars['Base64EncodedBinary']['output']
  /** Reads and enables pagination through a set of `DocumentLink`. */
  documentLinks: DocumentLinkConnection
  /** Reads and enables pagination through a set of `DocumentLink`. */
  documentLinksByLinkedId: DocumentLinkConnection
  /** Reads and enables pagination through a set of `DocumentPublishHistory`. */
  documentPublishHistories: DocumentPublishHistoryConnection
  /** Reads and enables pagination through a set of `DocumentTree`. */
  documentTrees: DocumentTreeConnection
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output']
  /** When the document was last published. */
  publishedAt?: Maybe<Scalars['Datetime']['output']>
  /** The user who last published this document. */
  publishedBy?: Maybe<Scalars['String']['output']>
  /** Serialized JSON of the last published version. Produced asynchronously by the publish worker. */
  publishedData?: Maybe<Scalars['JSON']['output']>
  rowId: Scalars['UUID']['output']
  /** Scheduled publish time. The worker will publish at this time. */
  scheduledAt?: Maybe<Scalars['Datetime']['output']>
  /** Publishing status: draft, pending, published, changed, or error. */
  status: Scalars['String']['output']
  /** Reads and enables pagination through a set of `SymbolTree`. */
  symbolTrees: SymbolTreeConnection
  /** Reads and enables pagination through a set of `TemplateTree`. */
  templateTrees: TemplateTreeConnection
  updatedAt: Scalars['Datetime']['output']
}

/** A collaborative document storing its state as a binary Yjs CRDT snapshot with publishing support. */
export type DocumentDocumentLinksArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<DocumentLinkCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<DocumentLinkOrderBy>>
}

/** A collaborative document storing its state as a binary Yjs CRDT snapshot with publishing support. */
export type DocumentDocumentLinksByLinkedIdArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<DocumentLinkCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<DocumentLinkOrderBy>>
}

/** A collaborative document storing its state as a binary Yjs CRDT snapshot with publishing support. */
export type DocumentDocumentPublishHistoriesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<DocumentPublishHistoryCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<DocumentPublishHistoryOrderBy>>
}

/** A collaborative document storing its state as a binary Yjs CRDT snapshot with publishing support. */
export type DocumentDocumentTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<DocumentTreeCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<DocumentTreeOrderBy>>
}

/** A collaborative document storing its state as a binary Yjs CRDT snapshot with publishing support. */
export type DocumentSymbolTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<SymbolTreeCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<SymbolTreeOrderBy>>
}

/** A collaborative document storing its state as a binary Yjs CRDT snapshot with publishing support. */
export type DocumentTemplateTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<TemplateTreeCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<TemplateTreeOrderBy>>
}

/**
 * A condition to be used against `Document` object types. All fields are tested
 * for equality and combined with a logical ‘and.’
 */
export type DocumentCondition = {
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `status` field. */
  status?: InputMaybe<Scalars['String']['input']>
}

/** A connection to a list of `Document` values. */
export type DocumentConnection = {
  __typename?: 'DocumentConnection'
  /** A list of edges which contains the `Document` and cursor to aid in pagination. */
  edges: Array<Maybe<DocumentEdge>>
  /** A list of `Document` objects. */
  nodes: Array<Maybe<Document>>
  /** Information to aid in pagination. */
  pageInfo: PageInfo
  /** The count of *all* `Document` you could get from the connection. */
  totalCount: Scalars['Int']['output']
}

/** A `Document` edge in the connection. */
export type DocumentEdge = {
  __typename?: 'DocumentEdge'
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>
  /** The `Document` at the end of the edge. */
  node?: Maybe<Document>
}

/** An input for mutations affecting `Document` */
export type DocumentInput = {
  createdAt?: InputMaybe<Scalars['Datetime']['input']>
  /** Binary Yjs document state, synced via Hocuspocus. */
  data: Scalars['Base64EncodedBinary']['input']
  rowId?: InputMaybe<Scalars['UUID']['input']>
}

/** Tracks which documents reference other documents via $symbol-ref nodes. Populated during publishing. */
export type DocumentLink = Node & {
  __typename?: 'DocumentLink'
  /** Reads a single `Document` that is related to this `DocumentLink`. */
  document?: Maybe<Document>
  /** The document containing the $symbol-ref. */
  documentId: Scalars['UUID']['output']
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output']
  /** Reads a single `Document` that is related to this `DocumentLink`. */
  linked?: Maybe<Document>
  /** The referenced symbol document. */
  linkedId: Scalars['UUID']['output']
}

/**
 * A condition to be used against `DocumentLink` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type DocumentLinkCondition = {
  /** Checks for equality with the object’s `documentId` field. */
  documentId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `linkedId` field. */
  linkedId?: InputMaybe<Scalars['UUID']['input']>
}

/** A connection to a list of `DocumentLink` values. */
export type DocumentLinkConnection = {
  __typename?: 'DocumentLinkConnection'
  /** A list of edges which contains the `DocumentLink` and cursor to aid in pagination. */
  edges: Array<Maybe<DocumentLinkEdge>>
  /** A list of `DocumentLink` objects. */
  nodes: Array<Maybe<DocumentLink>>
  /** Information to aid in pagination. */
  pageInfo: PageInfo
  /** The count of *all* `DocumentLink` you could get from the connection. */
  totalCount: Scalars['Int']['output']
}

/** A `DocumentLink` edge in the connection. */
export type DocumentLinkEdge = {
  __typename?: 'DocumentLinkEdge'
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>
  /** The `DocumentLink` at the end of the edge. */
  node?: Maybe<DocumentLink>
}

/** An input for mutations affecting `DocumentLink` */
export type DocumentLinkInput = {
  /** The document containing the $symbol-ref. */
  documentId: Scalars['UUID']['input']
  /** The referenced symbol document. */
  linkedId: Scalars['UUID']['input']
}

/** Methods to use when ordering `DocumentLink`. */
export enum DocumentLinkOrderBy {
  DocumentIdAsc = 'DOCUMENT_ID_ASC',
  DocumentIdDesc = 'DOCUMENT_ID_DESC',
  LinkedIdAsc = 'LINKED_ID_ASC',
  LinkedIdDesc = 'LINKED_ID_DESC',
  Natural = 'NATURAL',
  PrimaryKeyAsc = 'PRIMARY_KEY_ASC',
  PrimaryKeyDesc = 'PRIMARY_KEY_DESC',
}

/** Methods to use when ordering `Document`. */
export enum DocumentOrderBy {
  Natural = 'NATURAL',
  PrimaryKeyAsc = 'PRIMARY_KEY_ASC',
  PrimaryKeyDesc = 'PRIMARY_KEY_DESC',
  RowIdAsc = 'ROW_ID_ASC',
  RowIdDesc = 'ROW_ID_DESC',
  StatusAsc = 'STATUS_ASC',
  StatusDesc = 'STATUS_DESC',
}

/** Represents an update to a `Document`. Fields that are set will be updated. */
export type DocumentPatch = {
  /** Binary Yjs document state, synced via Hocuspocus. */
  data?: InputMaybe<Scalars['Base64EncodedBinary']['input']>
  /** When the document was last published. */
  publishedAt?: InputMaybe<Scalars['Datetime']['input']>
  /** The user who last published this document. */
  publishedBy?: InputMaybe<Scalars['String']['input']>
  /** Serialized JSON of the last published version. Produced asynchronously by the publish worker. */
  publishedData?: InputMaybe<Scalars['JSON']['input']>
  /** Scheduled publish time. The worker will publish at this time. */
  scheduledAt?: InputMaybe<Scalars['Datetime']['input']>
  /** Publishing status: draft, pending, published, changed, or error. */
  status?: InputMaybe<Scalars['String']['input']>
  updatedAt?: InputMaybe<Scalars['Datetime']['input']>
}

/** History of publish operations for documents. Each row stores a snapshot of the document at publish time. */
export type DocumentPublishHistory = Node & {
  __typename?: 'DocumentPublishHistory'
  action: Scalars['String']['output']
  createdAt: Scalars['Datetime']['output']
  /** Full Yjs binary snapshot at time of publish. */
  data: Scalars['Base64EncodedBinary']['output']
  /** Reads a single `Document` that is related to this `DocumentPublishHistory`. */
  document?: Maybe<Document>
  documentId: Scalars['UUID']['output']
  errorReason?: Maybe<Scalars['String']['output']>
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output']
  publishedBy: Scalars['String']['output']
  /** Serialized JSON produced by the publish worker. */
  publishedData?: Maybe<Scalars['JSON']['output']>
  rowId: Scalars['UUID']['output']
  /** Processing status: pending, processing, done, or error. */
  status: Scalars['String']['output']
}

/**
 * A condition to be used against `DocumentPublishHistory` object types. All fields
 * are tested for equality and combined with a logical ‘and.’
 */
export type DocumentPublishHistoryCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>
  /** Checks for equality with the object’s `documentId` field. */
  documentId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>
}

/** A connection to a list of `DocumentPublishHistory` values. */
export type DocumentPublishHistoryConnection = {
  __typename?: 'DocumentPublishHistoryConnection'
  /** A list of edges which contains the `DocumentPublishHistory` and cursor to aid in pagination. */
  edges: Array<Maybe<DocumentPublishHistoryEdge>>
  /** A list of `DocumentPublishHistory` objects. */
  nodes: Array<Maybe<DocumentPublishHistory>>
  /** Information to aid in pagination. */
  pageInfo: PageInfo
  /** The count of *all* `DocumentPublishHistory` you could get from the connection. */
  totalCount: Scalars['Int']['output']
}

/** A `DocumentPublishHistory` edge in the connection. */
export type DocumentPublishHistoryEdge = {
  __typename?: 'DocumentPublishHistoryEdge'
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>
  /** The `DocumentPublishHistory` at the end of the edge. */
  node?: Maybe<DocumentPublishHistory>
}

/** Methods to use when ordering `DocumentPublishHistory`. */
export enum DocumentPublishHistoryOrderBy {
  CreatedAtAsc = 'CREATED_AT_ASC',
  CreatedAtDesc = 'CREATED_AT_DESC',
  DocumentIdAsc = 'DOCUMENT_ID_ASC',
  DocumentIdDesc = 'DOCUMENT_ID_DESC',
  Natural = 'NATURAL',
  PrimaryKeyAsc = 'PRIMARY_KEY_ASC',
  PrimaryKeyDesc = 'PRIMARY_KEY_DESC',
  RowIdAsc = 'ROW_ID_ASC',
  RowIdDesc = 'ROW_ID_DESC',
}

/** A hierarchical page tree for organizing the site structure. */
export type DocumentTree = Node & {
  __typename?: 'DocumentTree'
  /** Reads and enables pagination through a set of `DocumentTree`. */
  childDocumentTrees: DocumentTreeConnection
  createdAt: Scalars['Datetime']['output']
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>
  /** Reads a single `Document` that is related to this `DocumentTree`. */
  document?: Maybe<Document>
  /** Optional reference to an associated document. */
  documentId?: Maybe<Scalars['UUID']['output']>
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output']
  /** Arbitrary JSON metadata for the node. */
  metadata: Scalars['JSON']['output']
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output']
  /** Reads a single `DocumentTree` that is related to this `DocumentTree`. */
  parent?: Maybe<DocumentTree>
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>
  /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
  path: Scalars['LTree']['output']
  /**
   * The fully resolved document content as JSON. All `$symbol-ref` nodes are
   * replaced inline with the referenced symbol's content, recursively.
   * For published pages, uses published symbol content. Only computed when requested.
   */
  resolvedDocument?: Maybe<Scalars['JSON']['output']>
  /** Unique identifier for the tree node. */
  rowId: Scalars['UUID']['output']
  /** URL-friendly identifier, unique among siblings (e.g. `about-us`). */
  slug: Scalars['String']['output']
  /** Materialized slug path for URL resolution (e.g. `products.about_us`). Managed automatically by tree operations. */
  slugPath: Scalars['LTree']['output']
  /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
  sortPath: Scalars['String']['output']
  updatedAt: Scalars['Datetime']['output']
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>
}

/** A hierarchical page tree for organizing the site structure. */
export type DocumentTreeChildDocumentTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<DocumentTreeCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<DocumentTreeOrderBy>>
}

/**
 * A condition to be used against `DocumentTree` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type DocumentTreeCondition = {
  /** Checks for equality with the object’s `documentId` field. */
  documentId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `orderIndex` field. */
  orderIndex?: InputMaybe<Scalars['String']['input']>
  /** Checks for equality with the object’s `parentId` field. */
  parentId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `path` field. */
  path?: InputMaybe<Scalars['LTree']['input']>
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `slug` field. */
  slug?: InputMaybe<Scalars['String']['input']>
  /** Checks for equality with the object’s `slugPath` field. */
  slugPath?: InputMaybe<Scalars['LTree']['input']>
  /** Checks for equality with the object’s `sortPath` field. */
  sortPath?: InputMaybe<Scalars['String']['input']>
}

/** A connection to a list of `DocumentTree` values. */
export type DocumentTreeConnection = {
  __typename?: 'DocumentTreeConnection'
  /** A list of edges which contains the `DocumentTree` and cursor to aid in pagination. */
  edges: Array<Maybe<DocumentTreeEdge>>
  /** A list of `DocumentTree` objects. */
  nodes: Array<Maybe<DocumentTree>>
  /** Information to aid in pagination. */
  pageInfo: PageInfo
  /** The count of *all* `DocumentTree` you could get from the connection. */
  totalCount: Scalars['Int']['output']
}

/** A `DocumentTree` edge in the connection. */
export type DocumentTreeEdge = {
  __typename?: 'DocumentTreeEdge'
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>
  /** The `DocumentTree` at the end of the edge. */
  node?: Maybe<DocumentTree>
}

/** An input for mutations affecting `DocumentTree` */
export type DocumentTreeInput = {
  createdAt?: InputMaybe<Scalars['Datetime']['input']>
  /** User who created this node. */
  createdBy?: InputMaybe<Scalars['String']['input']>
  /** Optional reference to an associated document. */
  documentId?: InputMaybe<Scalars['UUID']['input']>
  /** Arbitrary JSON metadata for the node. */
  metadata?: InputMaybe<Scalars['JSON']['input']>
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex?: InputMaybe<Scalars['String']['input']>
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: InputMaybe<Scalars['UUID']['input']>
  /** Unique identifier for the tree node. */
  rowId?: InputMaybe<Scalars['UUID']['input']>
  /** URL-friendly identifier, unique among siblings (e.g. `about-us`). */
  slug: Scalars['String']['input']
  updatedAt?: InputMaybe<Scalars['Datetime']['input']>
  /** User who last modified this node. */
  updatedBy?: InputMaybe<Scalars['String']['input']>
}

/** Methods to use when ordering `DocumentTree`. */
export enum DocumentTreeOrderBy {
  DocumentIdAsc = 'DOCUMENT_ID_ASC',
  DocumentIdDesc = 'DOCUMENT_ID_DESC',
  Natural = 'NATURAL',
  OrderIndexAsc = 'ORDER_INDEX_ASC',
  OrderIndexDesc = 'ORDER_INDEX_DESC',
  ParentIdAsc = 'PARENT_ID_ASC',
  ParentIdDesc = 'PARENT_ID_DESC',
  PathAsc = 'PATH_ASC',
  PathDesc = 'PATH_DESC',
  PrimaryKeyAsc = 'PRIMARY_KEY_ASC',
  PrimaryKeyDesc = 'PRIMARY_KEY_DESC',
  RowIdAsc = 'ROW_ID_ASC',
  RowIdDesc = 'ROW_ID_DESC',
  SlugAsc = 'SLUG_ASC',
  SlugDesc = 'SLUG_DESC',
  SlugPathAsc = 'SLUG_PATH_ASC',
  SlugPathDesc = 'SLUG_PATH_DESC',
  SortPathAsc = 'SORT_PATH_ASC',
  SortPathDesc = 'SORT_PATH_DESC',
}

/** Represents an update to a `DocumentTree`. Fields that are set will be updated. */
export type DocumentTreePatch = {
  createdAt?: InputMaybe<Scalars['Datetime']['input']>
  /** User who created this node. */
  createdBy?: InputMaybe<Scalars['String']['input']>
  /** Optional reference to an associated document. */
  documentId?: InputMaybe<Scalars['UUID']['input']>
  /** Arbitrary JSON metadata for the node. */
  metadata?: InputMaybe<Scalars['JSON']['input']>
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex?: InputMaybe<Scalars['String']['input']>
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: InputMaybe<Scalars['UUID']['input']>
  /** Unique identifier for the tree node. */
  rowId?: InputMaybe<Scalars['UUID']['input']>
  /** URL-friendly identifier, unique among siblings (e.g. `about-us`). */
  slug?: InputMaybe<Scalars['String']['input']>
  updatedAt?: InputMaybe<Scalars['Datetime']['input']>
  /** User who last modified this node. */
  updatedBy?: InputMaybe<Scalars['String']['input']>
}

/** All input for the `moveSymbolNode` mutation. */
export type MoveSymbolNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pNewOrderIndex?: InputMaybe<Scalars['String']['input']>
  pNewParentId?: InputMaybe<Scalars['UUID']['input']>
  pNodeId?: InputMaybe<Scalars['UUID']['input']>
}

/** The output of our `moveSymbolNode` mutation. */
export type MoveSymbolNodePayload = {
  __typename?: 'MoveSymbolNodePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<SymbolTree>
  /** An edge for our `SymbolTree`. May be used by Relay 1. */
  symbolTreeEdge?: Maybe<SymbolTreeEdge>
}

/** The output of our `moveSymbolNode` mutation. */
export type MoveSymbolNodePayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>
}

/** All input for the `moveTemplateNode` mutation. */
export type MoveTemplateNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pNewOrderIndex?: InputMaybe<Scalars['String']['input']>
  pNewParentId?: InputMaybe<Scalars['UUID']['input']>
  pNodeId?: InputMaybe<Scalars['UUID']['input']>
}

/** The output of our `moveTemplateNode` mutation. */
export type MoveTemplateNodePayload = {
  __typename?: 'MoveTemplateNodePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<TemplateTree>
  /** An edge for our `TemplateTree`. May be used by Relay 1. */
  templateTreeEdge?: Maybe<TemplateTreeEdge>
}

/** The output of our `moveTemplateNode` mutation. */
export type MoveTemplateNodePayloadTemplateTreeEdgeArgs = {
  orderBy?: Array<TemplateTreeOrderBy>
}

/** All input for the `moveTreeNode` mutation. */
export type MoveTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pNewOrderIndex?: InputMaybe<Scalars['String']['input']>
  pNewParentId?: InputMaybe<Scalars['UUID']['input']>
  pNodeId?: InputMaybe<Scalars['UUID']['input']>
}

/** The output of our `moveTreeNode` mutation. */
export type MoveTreeNodePayload = {
  __typename?: 'MoveTreeNodePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** An edge for our `DocumentTree`. May be used by Relay 1. */
  documentTreeEdge?: Maybe<DocumentTreeEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<DocumentTree>
}

/** The output of our `moveTreeNode` mutation. */
export type MoveTreeNodePayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>
}

/** The root mutation type which contains root level fields which mutate data. */
export type Mutation = {
  __typename?: 'Mutation'
  /** Creates a new symbol tree node (folder or symbol) under the given parent. */
  addSymbolNode?: Maybe<AddSymbolNodePayload>
  /** Creates a new template tree node (folder or template) under the given parent. */
  addTemplateNode?: Maybe<AddTemplateNodePayload>
  /** Creates a new page node under the given parent. Automatically computes the materialized `path` and `slugPath`. Pass `null` as parent to create a root-level node. */
  addTreeNode?: Maybe<AddTreeNodePayload>
  /** Creates a single `Document`. */
  createDocument?: Maybe<CreateDocumentPayload>
  /** Creates a single `DocumentLink`. */
  createDocumentLink?: Maybe<CreateDocumentLinkPayload>
  /** Creates a single `DocumentTree`. */
  createDocumentTree?: Maybe<CreateDocumentTreePayload>
  /** Deletes a single `Document` using a unique key. */
  deleteDocument?: Maybe<DeleteDocumentPayload>
  /** Deletes a single `Document` using its globally unique id. */
  deleteDocumentById?: Maybe<DeleteDocumentPayload>
  /** Deletes a single `DocumentLink` using a unique key. */
  deleteDocumentLink?: Maybe<DeleteDocumentLinkPayload>
  /** Deletes a single `DocumentLink` using its globally unique id. */
  deleteDocumentLinkById?: Maybe<DeleteDocumentLinkPayload>
  /** Deletes a single `DocumentTree` using a unique key. */
  deleteDocumentTree?: Maybe<DeleteDocumentTreePayload>
  /** Deletes a single `DocumentTree` using its globally unique id. */
  deleteDocumentTreeById?: Maybe<DeleteDocumentTreePayload>
  /** Deletes a single `DocumentTree` using a unique key. */
  deleteDocumentTreeByParentIdAndSlug?: Maybe<DeleteDocumentTreePayload>
  /** Deletes a symbol tree node. All descendant nodes are removed via cascade. */
  deleteSymbolNode?: Maybe<DeleteSymbolNodePayload>
  /** Deletes a template tree node. All descendant nodes are removed via cascade. */
  deleteTemplateNode?: Maybe<DeleteTemplateNodePayload>
  /** Deletes a page node. All descendant nodes are removed via cascade. */
  deleteTreeNode?: Maybe<DeleteTreeNodePayload>
  /** Moves a symbol tree node to a new parent. Updates paths for the node and all its descendants. Raises an error if the move would create a cycle. */
  moveSymbolNode?: Maybe<MoveSymbolNodePayload>
  /** Moves a template tree node to a new parent. Updates paths for the node and all its descendants. Raises an error if the move would create a cycle. */
  moveTemplateNode?: Maybe<MoveTemplateNodePayload>
  /** Moves a page node to a new parent (or to root level if `null`). Updates `path` and `slugPath` for the node and all its descendants. Optionally sets a new order index. Raises an error if the move would create a cycle. */
  moveTreeNode?: Maybe<MoveTreeNodePayload>
  /** Initiates publishing of a document. Requires publisher or admin role. Creates a pending publish job that will be processed asynchronously by the worker. */
  publishDocument?: Maybe<PublishDocumentPayload>
  /** Renames the slug of a symbol tree node. Updates the `slugPath` for the node and all its descendants. */
  renameSymbolNodeSlug?: Maybe<RenameSymbolNodeSlugPayload>
  /** Renames the slug of a template tree node. Updates the `slugPath` for the node and all its descendants. */
  renameTemplateNodeSlug?: Maybe<RenameTemplateNodeSlugPayload>
  /** Renames the slug of a page node. Updates the `slugPath` for the node and all its descendants. */
  renameTreeNodeSlug?: Maybe<RenameTreeNodeSlugPayload>
  /** Updates the order index of a symbol tree node to change its position among siblings. */
  reorderSymbolNode?: Maybe<ReorderSymbolNodePayload>
  /** Updates the order index of a template tree node to change its position among siblings. */
  reorderTemplateNode?: Maybe<ReorderTemplateNodePayload>
  /** Updates the order index of a page node to change its position among siblings. */
  reorderTreeNode?: Maybe<ReorderTreeNodePayload>
  /** Schedules a document for future publishing. Requires publisher or admin role. */
  scheduleDocument?: Maybe<ScheduleDocumentPayload>
  /** Unpublishes a document, removing it from the public site. Requires publisher or admin role. */
  unpublishDocument?: Maybe<UnpublishDocumentPayload>
  /** Updates a single `Document` using a unique key and a patch. */
  updateDocument?: Maybe<UpdateDocumentPayload>
  /** Updates a single `Document` using its globally unique id and a patch. */
  updateDocumentById?: Maybe<UpdateDocumentPayload>
  /** Updates a single `DocumentTree` using a unique key and a patch. */
  updateDocumentTree?: Maybe<UpdateDocumentTreePayload>
  /** Updates a single `DocumentTree` using its globally unique id and a patch. */
  updateDocumentTreeById?: Maybe<UpdateDocumentTreePayload>
  /** Updates a single `DocumentTree` using a unique key and a patch. */
  updateDocumentTreeByParentIdAndSlug?: Maybe<UpdateDocumentTreePayload>
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationAddSymbolNodeArgs = {
  input: AddSymbolNodeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationAddTemplateNodeArgs = {
  input: AddTemplateNodeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationAddTreeNodeArgs = {
  input: AddTreeNodeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateDocumentArgs = {
  input: CreateDocumentInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateDocumentLinkArgs = {
  input: CreateDocumentLinkInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateDocumentTreeArgs = {
  input: CreateDocumentTreeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteDocumentArgs = {
  input: DeleteDocumentInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteDocumentByIdArgs = {
  input: DeleteDocumentByIdInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteDocumentLinkArgs = {
  input: DeleteDocumentLinkInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteDocumentLinkByIdArgs = {
  input: DeleteDocumentLinkByIdInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteDocumentTreeArgs = {
  input: DeleteDocumentTreeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteDocumentTreeByIdArgs = {
  input: DeleteDocumentTreeByIdInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteDocumentTreeByParentIdAndSlugArgs = {
  input: DeleteDocumentTreeByParentIdAndSlugInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteSymbolNodeArgs = {
  input: DeleteSymbolNodeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteTemplateNodeArgs = {
  input: DeleteTemplateNodeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteTreeNodeArgs = {
  input: DeleteTreeNodeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationMoveSymbolNodeArgs = {
  input: MoveSymbolNodeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationMoveTemplateNodeArgs = {
  input: MoveTemplateNodeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationMoveTreeNodeArgs = {
  input: MoveTreeNodeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationPublishDocumentArgs = {
  input: PublishDocumentInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationRenameSymbolNodeSlugArgs = {
  input: RenameSymbolNodeSlugInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationRenameTemplateNodeSlugArgs = {
  input: RenameTemplateNodeSlugInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationRenameTreeNodeSlugArgs = {
  input: RenameTreeNodeSlugInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationReorderSymbolNodeArgs = {
  input: ReorderSymbolNodeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationReorderTemplateNodeArgs = {
  input: ReorderTemplateNodeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationReorderTreeNodeArgs = {
  input: ReorderTreeNodeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationScheduleDocumentArgs = {
  input: ScheduleDocumentInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationUnpublishDocumentArgs = {
  input: UnpublishDocumentInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateDocumentArgs = {
  input: UpdateDocumentInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateDocumentByIdArgs = {
  input: UpdateDocumentByIdInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateDocumentTreeArgs = {
  input: UpdateDocumentTreeInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateDocumentTreeByIdArgs = {
  input: UpdateDocumentTreeByIdInput
}

/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateDocumentTreeByParentIdAndSlugArgs = {
  input: UpdateDocumentTreeByParentIdAndSlugInput
}

/** An object with a globally unique `ID`. */
export type Node = {
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output']
}

/** Information about pagination in a connection. */
export type PageInfo = {
  __typename?: 'PageInfo'
  /** When paginating forwards, the cursor to continue. */
  endCursor?: Maybe<Scalars['Cursor']['output']>
  /** When paginating forwards, are there more items? */
  hasNextPage: Scalars['Boolean']['output']
  /** When paginating backwards, are there more items? */
  hasPreviousPage: Scalars['Boolean']['output']
  /** When paginating backwards, the cursor to continue. */
  startCursor?: Maybe<Scalars['Cursor']['output']>
}

/** All input for the `publishDocument` mutation. */
export type PublishDocumentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>
}

/** The output of our `publishDocument` mutation. */
export type PublishDocumentPayload = {
  __typename?: 'PublishDocumentPayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** An edge for our `Document`. May be used by Relay 1. */
  documentEdge?: Maybe<DocumentEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<Document>
}

/** The output of our `publishDocument` mutation. */
export type PublishDocumentPayloadDocumentEdgeArgs = {
  orderBy?: Array<DocumentOrderBy>
}

/** The root query type which gives access points into the data universe. */
export type Query = Node & {
  __typename?: 'Query'
  /** Get a single `AuditDocumentDetail`. */
  auditDocumentDetail?: Maybe<AuditDocumentDetail>
  /** Reads a single `AuditDocumentDetail` using its globally unique `ID`. */
  auditDocumentDetailById?: Maybe<AuditDocumentDetail>
  /** Reads and enables pagination through a set of `AuditDocumentDetail`. */
  auditDocumentDetails?: Maybe<AuditDocumentDetailConnection>
  /** Reads and enables pagination through a set of `AuditLog`. */
  auditLogs?: Maybe<AuditLogConnection>
  /** Get a single `AuditPageDetail`. */
  auditPageDetail?: Maybe<AuditPageDetail>
  /** Reads a single `AuditPageDetail` using its globally unique `ID`. */
  auditPageDetailById?: Maybe<AuditPageDetail>
  /** Reads and enables pagination through a set of `AuditPageDetail`. */
  auditPageDetails?: Maybe<AuditPageDetailConnection>
  /** Get a single `AuditSymbolDetail`. */
  auditSymbolDetail?: Maybe<AuditSymbolDetail>
  /** Reads a single `AuditSymbolDetail` using its globally unique `ID`. */
  auditSymbolDetailById?: Maybe<AuditSymbolDetail>
  /** Reads and enables pagination through a set of `AuditSymbolDetail`. */
  auditSymbolDetails?: Maybe<AuditSymbolDetailConnection>
  /** Get a single `AuditTemplateDetail`. */
  auditTemplateDetail?: Maybe<AuditTemplateDetail>
  /** Reads a single `AuditTemplateDetail` using its globally unique `ID`. */
  auditTemplateDetailById?: Maybe<AuditTemplateDetail>
  /** Reads and enables pagination through a set of `AuditTemplateDetail`. */
  auditTemplateDetails?: Maybe<AuditTemplateDetailConnection>
  /** Returns the email address of the currently authenticated user, or null if not authenticated. */
  currentUserEmail?: Maybe<Scalars['String']['output']>
  /** Returns the ID of the currently authenticated user, or null if not authenticated. */
  currentUserId?: Maybe<Scalars['String']['output']>
  /** Returns the display name of the currently authenticated user, or null if not authenticated. */
  currentUserName?: Maybe<Scalars['String']['output']>
  /** Returns the role of the currently authenticated user (e.g. `user`, `admin`), or null if not authenticated. */
  currentUserRole?: Maybe<Scalars['String']['output']>
  /** Get a single `Document`. */
  document?: Maybe<Document>
  /** Reads a single `Document` using its globally unique `ID`. */
  documentById?: Maybe<Document>
  /** Get a single `DocumentLink`. */
  documentLink?: Maybe<DocumentLink>
  /** Reads a single `DocumentLink` using its globally unique `ID`. */
  documentLinkById?: Maybe<DocumentLink>
  /** Reads and enables pagination through a set of `DocumentLink`. */
  documentLinks?: Maybe<DocumentLinkConnection>
  /** Reads and enables pagination through a set of `DocumentPublishHistory`. */
  documentPublishHistories?: Maybe<DocumentPublishHistoryConnection>
  /** Get a single `DocumentPublishHistory`. */
  documentPublishHistory?: Maybe<DocumentPublishHistory>
  /** Reads a single `DocumentPublishHistory` using its globally unique `ID`. */
  documentPublishHistoryById?: Maybe<DocumentPublishHistory>
  /** Get a single `DocumentTree`. */
  documentTree?: Maybe<DocumentTree>
  /** Reads a single `DocumentTree` using its globally unique `ID`. */
  documentTreeById?: Maybe<DocumentTree>
  /** Get a single `DocumentTree`. */
  documentTreeByParentIdAndSlug?: Maybe<DocumentTree>
  /** Reads and enables pagination through a set of `DocumentTree`. */
  documentTrees?: Maybe<DocumentTreeConnection>
  /** Reads and enables pagination through a set of `Document`. */
  documents?: Maybe<DocumentConnection>
  /** Returns all page nodes in a subtree as a flat list, ordered for depth-first traversal. Pass `null` as root to get the entire tree. Use `max_depth` to limit traversal depth. */
  fetchSubtree?: Maybe<DocumentTreeConnection>
  /** Returns all symbol tree nodes in a subtree as a flat list, ordered for depth-first traversal. */
  fetchSymbolSubtree?: Maybe<SymbolTreeConnection>
  /** Returns all template tree nodes in a subtree as a flat list, ordered for depth-first traversal. */
  fetchTemplateSubtree?: Maybe<TemplateTreeConnection>
  /** The root query type must be a `Node` to work well with Relay 1 mutations. This just resolves to `query`. */
  id: Scalars['ID']['output']
  /** Returns true if the current session has an authenticated user. */
  isAuthenticated?: Maybe<Scalars['Boolean']['output']>
  /** Fetches an object given its globally unique `ID`. */
  node?: Maybe<Node>
  /**
   * Exposes the root query type nested one level down. This is helpful for Relay 1
   * which can only query top level fields if they are in a particular form.
   */
  query: Query
  /**
   * Resolves a page by its URL slug path. Returns the current draft/live version.
   * Requires authentication. Falls back to published content for symbols.
   */
  resolvePage?: Maybe<DocumentTree>
  /**
   * Resolves a page by its URL slug path (e.g. `products/widgets`).
   * Returns the published version of the page. Accessible by anonymous users.
   * Use the `resolvedDocument` field to get the fully assembled page content with all symbols inlined.
   */
  resolvePublishedPage?: Maybe<DocumentTree>
  /**
   * Resolves a symbol by its path (e.g. `navigation/header`).
   * Returns the published version. Accessible by anonymous users.
   */
  resolvePublishedSymbol?: Maybe<SymbolTree>
  /**
   * Resolves a symbol by its path. Returns the current draft/live version.
   * Requires authentication.
   */
  resolveSymbol?: Maybe<SymbolTree>
  /** Resolves a slash-separated path (e.g. `navigation/header`) to a symbol tree node. */
  resolveSymbolPath?: Maybe<SymbolTree>
  /** Resolves a slash-separated path (e.g. `navigation/header`) to a template tree node. */
  resolveTemplatePath?: Maybe<TemplateTree>
  /** Resolves a URL path (e.g. `products/widgets`) to a page node by converting it to the internal slug path format and looking it up. */
  resolveTreePath?: Maybe<DocumentTree>
  /** Reads a single `Symbol` using its globally unique `ID`. */
  symbolById?: Maybe<Symbol>
  /** Returns the direct children of a symbol tree node, ordered by `orderIndex`. Pass `null` to get root-level nodes. */
  symbolChildren?: Maybe<SymbolTreeConnection>
  /** Reads a single `SymbolFolder` using its globally unique `ID`. */
  symbolFolderById?: Maybe<SymbolFolder>
  /** Reads and enables pagination through a set of `SymbolTree`. */
  symbolTrees?: Maybe<SymbolTreeConnection>
  /** Reads a single `Template` using its globally unique `ID`. */
  templateById?: Maybe<Template>
  /** Returns the direct children of a template tree node, ordered by `orderIndex`. Pass `null` to get root-level nodes. */
  templateChildren?: Maybe<TemplateTreeConnection>
  /** Reads a single `TemplateFolder` using its globally unique `ID`. */
  templateFolderById?: Maybe<TemplateFolder>
  /** Reads and enables pagination through a set of `TemplateTree`. */
  templateTrees?: Maybe<TemplateTreeConnection>
  /** Returns the direct children of a page node, ordered by `orderIndex`. Pass `null` to get root-level nodes. */
  treeChildren?: Maybe<DocumentTreeConnection>
}

/** The root query type which gives access points into the data universe. */
export type QueryAuditDocumentDetailArgs = {
  auditId: Scalars['UUID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryAuditDocumentDetailByIdArgs = {
  id: Scalars['ID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryAuditDocumentDetailsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<AuditDocumentDetailCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<AuditDocumentDetailOrderBy>>
}

/** The root query type which gives access points into the data universe. */
export type QueryAuditLogsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<AuditLogCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<AuditLogOrderBy>>
}

/** The root query type which gives access points into the data universe. */
export type QueryAuditPageDetailArgs = {
  auditId: Scalars['UUID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryAuditPageDetailByIdArgs = {
  id: Scalars['ID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryAuditPageDetailsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<AuditPageDetailCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<AuditPageDetailOrderBy>>
}

/** The root query type which gives access points into the data universe. */
export type QueryAuditSymbolDetailArgs = {
  auditId: Scalars['UUID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryAuditSymbolDetailByIdArgs = {
  id: Scalars['ID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryAuditSymbolDetailsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<AuditSymbolDetailCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<AuditSymbolDetailOrderBy>>
}

/** The root query type which gives access points into the data universe. */
export type QueryAuditTemplateDetailArgs = {
  auditId: Scalars['UUID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryAuditTemplateDetailByIdArgs = {
  id: Scalars['ID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryAuditTemplateDetailsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<AuditTemplateDetailCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<AuditTemplateDetailOrderBy>>
}

/** The root query type which gives access points into the data universe. */
export type QueryDocumentArgs = {
  rowId: Scalars['UUID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryDocumentByIdArgs = {
  id: Scalars['ID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryDocumentLinkArgs = {
  documentId: Scalars['UUID']['input']
  linkedId: Scalars['UUID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryDocumentLinkByIdArgs = {
  id: Scalars['ID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryDocumentLinksArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<DocumentLinkCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<DocumentLinkOrderBy>>
}

/** The root query type which gives access points into the data universe. */
export type QueryDocumentPublishHistoriesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<DocumentPublishHistoryCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<DocumentPublishHistoryOrderBy>>
}

/** The root query type which gives access points into the data universe. */
export type QueryDocumentPublishHistoryArgs = {
  rowId: Scalars['UUID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryDocumentPublishHistoryByIdArgs = {
  id: Scalars['ID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryDocumentTreeArgs = {
  rowId: Scalars['UUID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryDocumentTreeByIdArgs = {
  id: Scalars['ID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryDocumentTreeByParentIdAndSlugArgs = {
  parentId: Scalars['UUID']['input']
  slug: Scalars['String']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryDocumentTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<DocumentTreeCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<DocumentTreeOrderBy>>
}

/** The root query type which gives access points into the data universe. */
export type QueryDocumentsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<DocumentCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<DocumentOrderBy>>
}

/** The root query type which gives access points into the data universe. */
export type QueryFetchSubtreeArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  first?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  pMaxDepth?: InputMaybe<Scalars['Int']['input']>
  pRootId?: InputMaybe<Scalars['UUID']['input']>
}

/** The root query type which gives access points into the data universe. */
export type QueryFetchSymbolSubtreeArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  first?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  pMaxDepth?: InputMaybe<Scalars['Int']['input']>
  pRootId?: InputMaybe<Scalars['UUID']['input']>
}

/** The root query type which gives access points into the data universe. */
export type QueryFetchTemplateSubtreeArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  first?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  pMaxDepth?: InputMaybe<Scalars['Int']['input']>
  pRootId?: InputMaybe<Scalars['UUID']['input']>
}

/** The root query type which gives access points into the data universe. */
export type QueryNodeArgs = {
  id: Scalars['ID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryResolvePageArgs = {
  slugPath: Scalars['String']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryResolvePublishedPageArgs = {
  slugPath: Scalars['String']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryResolvePublishedSymbolArgs = {
  slugPath: Scalars['String']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryResolveSymbolArgs = {
  slugPath: Scalars['String']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryResolveSymbolPathArgs = {
  pUrlPath: Scalars['String']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryResolveTemplatePathArgs = {
  pUrlPath: Scalars['String']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryResolveTreePathArgs = {
  pUrlPath: Scalars['String']['input']
}

/** The root query type which gives access points into the data universe. */
export type QuerySymbolByIdArgs = {
  id: Scalars['ID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QuerySymbolChildrenArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  first?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  pParentId?: InputMaybe<Scalars['UUID']['input']>
}

/** The root query type which gives access points into the data universe. */
export type QuerySymbolFolderByIdArgs = {
  id: Scalars['ID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QuerySymbolTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<SymbolTreeCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<SymbolTreeOrderBy>>
}

/** The root query type which gives access points into the data universe. */
export type QueryTemplateByIdArgs = {
  id: Scalars['ID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryTemplateChildrenArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  first?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  pParentId?: InputMaybe<Scalars['UUID']['input']>
}

/** The root query type which gives access points into the data universe. */
export type QueryTemplateFolderByIdArgs = {
  id: Scalars['ID']['input']
}

/** The root query type which gives access points into the data universe. */
export type QueryTemplateTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<TemplateTreeCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<TemplateTreeOrderBy>>
}

/** The root query type which gives access points into the data universe. */
export type QueryTreeChildrenArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  first?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  pParentId?: InputMaybe<Scalars['UUID']['input']>
}

/** All input for the `renameSymbolNodeSlug` mutation. */
export type RenameSymbolNodeSlugInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pNewSlug?: InputMaybe<Scalars['String']['input']>
  pNodeId?: InputMaybe<Scalars['UUID']['input']>
}

/** The output of our `renameSymbolNodeSlug` mutation. */
export type RenameSymbolNodeSlugPayload = {
  __typename?: 'RenameSymbolNodeSlugPayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<SymbolTree>
  /** An edge for our `SymbolTree`. May be used by Relay 1. */
  symbolTreeEdge?: Maybe<SymbolTreeEdge>
}

/** The output of our `renameSymbolNodeSlug` mutation. */
export type RenameSymbolNodeSlugPayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>
}

/** All input for the `renameTemplateNodeSlug` mutation. */
export type RenameTemplateNodeSlugInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pNewSlug?: InputMaybe<Scalars['String']['input']>
  pNodeId?: InputMaybe<Scalars['UUID']['input']>
}

/** The output of our `renameTemplateNodeSlug` mutation. */
export type RenameTemplateNodeSlugPayload = {
  __typename?: 'RenameTemplateNodeSlugPayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<TemplateTree>
  /** An edge for our `TemplateTree`. May be used by Relay 1. */
  templateTreeEdge?: Maybe<TemplateTreeEdge>
}

/** The output of our `renameTemplateNodeSlug` mutation. */
export type RenameTemplateNodeSlugPayloadTemplateTreeEdgeArgs = {
  orderBy?: Array<TemplateTreeOrderBy>
}

/** All input for the `renameTreeNodeSlug` mutation. */
export type RenameTreeNodeSlugInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pNewSlug?: InputMaybe<Scalars['String']['input']>
  pNodeId?: InputMaybe<Scalars['UUID']['input']>
}

/** The output of our `renameTreeNodeSlug` mutation. */
export type RenameTreeNodeSlugPayload = {
  __typename?: 'RenameTreeNodeSlugPayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** An edge for our `DocumentTree`. May be used by Relay 1. */
  documentTreeEdge?: Maybe<DocumentTreeEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<DocumentTree>
}

/** The output of our `renameTreeNodeSlug` mutation. */
export type RenameTreeNodeSlugPayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>
}

/** All input for the `reorderSymbolNode` mutation. */
export type ReorderSymbolNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pNewOrderIndex: Scalars['String']['input']
  pNodeId: Scalars['UUID']['input']
}

/** The output of our `reorderSymbolNode` mutation. */
export type ReorderSymbolNodePayload = {
  __typename?: 'ReorderSymbolNodePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<SymbolTree>
  /** An edge for our `SymbolTree`. May be used by Relay 1. */
  symbolTreeEdge?: Maybe<SymbolTreeEdge>
}

/** The output of our `reorderSymbolNode` mutation. */
export type ReorderSymbolNodePayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>
}

/** All input for the `reorderTemplateNode` mutation. */
export type ReorderTemplateNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pNewOrderIndex: Scalars['String']['input']
  pNodeId: Scalars['UUID']['input']
}

/** The output of our `reorderTemplateNode` mutation. */
export type ReorderTemplateNodePayload = {
  __typename?: 'ReorderTemplateNodePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<TemplateTree>
  /** An edge for our `TemplateTree`. May be used by Relay 1. */
  templateTreeEdge?: Maybe<TemplateTreeEdge>
}

/** The output of our `reorderTemplateNode` mutation. */
export type ReorderTemplateNodePayloadTemplateTreeEdgeArgs = {
  orderBy?: Array<TemplateTreeOrderBy>
}

/** All input for the `reorderTreeNode` mutation. */
export type ReorderTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pNewOrderIndex: Scalars['String']['input']
  pNodeId: Scalars['UUID']['input']
}

/** The output of our `reorderTreeNode` mutation. */
export type ReorderTreeNodePayload = {
  __typename?: 'ReorderTreeNodePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** An edge for our `DocumentTree`. May be used by Relay 1. */
  documentTreeEdge?: Maybe<DocumentTreeEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<DocumentTree>
}

/** The output of our `reorderTreeNode` mutation. */
export type ReorderTreeNodePayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>
}

/** All input for the `scheduleDocument` mutation. */
export type ScheduleDocumentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>
  pScheduledAt?: InputMaybe<Scalars['Datetime']['input']>
}

/** The output of our `scheduleDocument` mutation. */
export type ScheduleDocumentPayload = {
  __typename?: 'ScheduleDocumentPayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** An edge for our `Document`. May be used by Relay 1. */
  documentEdge?: Maybe<DocumentEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<Document>
}

/** The output of our `scheduleDocument` mutation. */
export type ScheduleDocumentPayloadDocumentEdgeArgs = {
  orderBy?: Array<DocumentOrderBy>
}

/** A hierarchical tree for organizing reusable symbols. */
export type Symbol = Node &
  SymbolTree & {
    __typename?: 'Symbol'
    /** Reads and enables pagination through a set of `SymbolTree`. */
    childSymbolTrees: SymbolTreeConnection
    createdAt: Scalars['Datetime']['output']
    /** User who created this node. */
    createdBy?: Maybe<Scalars['String']['output']>
    /** Reads a single `Document` that is related to this `SymbolTree`. */
    document?: Maybe<Document>
    /** Reference to the symbol document. Required for symbol nodes, null for folders. */
    documentId?: Maybe<Scalars['UUID']['output']>
    /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
    id: Scalars['ID']['output']
    /** Arbitrary JSON metadata for the node. */
    metadata: Scalars['JSON']['output']
    /** Node type discriminator: `folder` or `symbol`. */
    nodeType: Scalars['String']['output']
    /** Fractional index string for sibling ordering, computed client-side. */
    orderIndex: Scalars['String']['output']
    /** Reads a single `SymbolTree` that is related to this `SymbolTree`. */
    parent?: Maybe<SymbolTree>
    /** Reference to the parent node. Null for root-level nodes. */
    parentId?: Maybe<Scalars['UUID']['output']>
    /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
    path: Scalars['LTree']['output']
    /**
     * The fully resolved symbol content as JSON. Nested symbol references are
     * inlined recursively. Only computed when requested.
     */
    resolvedDocument?: Maybe<Scalars['JSON']['output']>
    /** Unique identifier for the symbol tree node. */
    rowId: Scalars['UUID']['output']
    /** URL-friendly identifier, unique among siblings (e.g. `header`). */
    slug: Scalars['String']['output']
    /** Materialized slug path for symbol resolution (e.g. `navigation.header`). Managed automatically by tree operations. */
    slugPath: Scalars['LTree']['output']
    /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
    sortPath: Scalars['String']['output']
    updatedAt: Scalars['Datetime']['output']
    /** User who last modified this node. */
    updatedBy?: Maybe<Scalars['String']['output']>
  }

/** A hierarchical tree for organizing reusable symbols. */
export type SymbolChildSymbolTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<SymbolTreeCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<SymbolTreeOrderBy>>
}

/** A hierarchical tree for organizing reusable symbols. */
export type SymbolFolder = Node &
  SymbolTree & {
    __typename?: 'SymbolFolder'
    /** Reads and enables pagination through a set of `SymbolTree`. */
    childSymbolTrees: SymbolTreeConnection
    createdAt: Scalars['Datetime']['output']
    /** User who created this node. */
    createdBy?: Maybe<Scalars['String']['output']>
    /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
    id: Scalars['ID']['output']
    /** Arbitrary JSON metadata for the node. */
    metadata: Scalars['JSON']['output']
    /** Node type discriminator: `folder` or `symbol`. */
    nodeType: Scalars['String']['output']
    /** Fractional index string for sibling ordering, computed client-side. */
    orderIndex: Scalars['String']['output']
    /** Reads a single `SymbolTree` that is related to this `SymbolTree`. */
    parent?: Maybe<SymbolTree>
    /** Reference to the parent node. Null for root-level nodes. */
    parentId?: Maybe<Scalars['UUID']['output']>
    /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
    path: Scalars['LTree']['output']
    /** Unique identifier for the symbol tree node. */
    rowId: Scalars['UUID']['output']
    /** URL-friendly identifier, unique among siblings (e.g. `header`). */
    slug: Scalars['String']['output']
    /** Materialized slug path for symbol resolution (e.g. `navigation.header`). Managed automatically by tree operations. */
    slugPath: Scalars['LTree']['output']
    /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
    sortPath: Scalars['String']['output']
    updatedAt: Scalars['Datetime']['output']
    /** User who last modified this node. */
    updatedBy?: Maybe<Scalars['String']['output']>
  }

/** A hierarchical tree for organizing reusable symbols. */
export type SymbolFolderChildSymbolTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<SymbolTreeCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<SymbolTreeOrderBy>>
}

/** A hierarchical tree for organizing reusable symbols. */
export type SymbolTree = {
  /** Reads and enables pagination through a set of `SymbolTree`. */
  childSymbolTrees: SymbolTreeConnection
  createdAt: Scalars['Datetime']['output']
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output']
  /** Arbitrary JSON metadata for the node. */
  metadata: Scalars['JSON']['output']
  /** Node type discriminator: `folder` or `symbol`. */
  nodeType: Scalars['String']['output']
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output']
  /** Reads a single `SymbolTree` that is related to this `SymbolTree`. */
  parent?: Maybe<SymbolTree>
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>
  /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
  path: Scalars['LTree']['output']
  /** Unique identifier for the symbol tree node. */
  rowId: Scalars['UUID']['output']
  /** URL-friendly identifier, unique among siblings (e.g. `header`). */
  slug: Scalars['String']['output']
  /** Materialized slug path for symbol resolution (e.g. `navigation.header`). Managed automatically by tree operations. */
  slugPath: Scalars['LTree']['output']
  /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
  sortPath: Scalars['String']['output']
  updatedAt: Scalars['Datetime']['output']
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>
}

/** A hierarchical tree for organizing reusable symbols. */
export type SymbolTreeChildSymbolTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
}

/**
 * A condition to be used against `SymbolTree` object types. All fields are tested
 * for equality and combined with a logical ‘and.’
 */
export type SymbolTreeCondition = {
  /** Checks for equality with the object’s `orderIndex` field. */
  orderIndex?: InputMaybe<Scalars['String']['input']>
  /** Checks for equality with the object’s `parentId` field. */
  parentId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `path` field. */
  path?: InputMaybe<Scalars['LTree']['input']>
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `slug` field. */
  slug?: InputMaybe<Scalars['String']['input']>
  /** Checks for equality with the object’s `slugPath` field. */
  slugPath?: InputMaybe<Scalars['LTree']['input']>
  /** Checks for equality with the object’s `sortPath` field. */
  sortPath?: InputMaybe<Scalars['String']['input']>
}

/** A connection to a list of `SymbolTree` values. */
export type SymbolTreeConnection = {
  __typename?: 'SymbolTreeConnection'
  /** A list of edges which contains the `SymbolTree` and cursor to aid in pagination. */
  edges: Array<Maybe<SymbolTreeEdge>>
  /** A list of `SymbolTree` objects. */
  nodes: Array<Maybe<SymbolTree>>
  /** Information to aid in pagination. */
  pageInfo: PageInfo
  /** The count of *all* `SymbolTree` you could get from the connection. */
  totalCount: Scalars['Int']['output']
}

/** A `SymbolTree` edge in the connection. */
export type SymbolTreeEdge = {
  __typename?: 'SymbolTreeEdge'
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>
  /** The `SymbolTree` at the end of the edge. */
  node?: Maybe<SymbolTree>
}

/** Methods to use when ordering `SymbolTree`. */
export enum SymbolTreeOrderBy {
  Natural = 'NATURAL',
  OrderIndexAsc = 'ORDER_INDEX_ASC',
  OrderIndexDesc = 'ORDER_INDEX_DESC',
  ParentIdAsc = 'PARENT_ID_ASC',
  ParentIdDesc = 'PARENT_ID_DESC',
  PathAsc = 'PATH_ASC',
  PathDesc = 'PATH_DESC',
  PrimaryKeyAsc = 'PRIMARY_KEY_ASC',
  PrimaryKeyDesc = 'PRIMARY_KEY_DESC',
  RowIdAsc = 'ROW_ID_ASC',
  RowIdDesc = 'ROW_ID_DESC',
  SlugAsc = 'SLUG_ASC',
  SlugDesc = 'SLUG_DESC',
  SlugPathAsc = 'SLUG_PATH_ASC',
  SlugPathDesc = 'SLUG_PATH_DESC',
  SortPathAsc = 'SORT_PATH_ASC',
  SortPathDesc = 'SORT_PATH_DESC',
}

/** A hierarchical tree for organizing page templates. */
export type Template = Node &
  TemplateTree & {
    __typename?: 'Template'
    /** Reads and enables pagination through a set of `TemplateTree`. */
    childTemplateTrees: TemplateTreeConnection
    createdAt: Scalars['Datetime']['output']
    /** User who created this node. */
    createdBy?: Maybe<Scalars['String']['output']>
    /** Reads a single `Document` that is related to this `TemplateTree`. */
    document?: Maybe<Document>
    /** Reference to the template document. Required for template nodes, null for folders. */
    documentId?: Maybe<Scalars['UUID']['output']>
    /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
    id: Scalars['ID']['output']
    /** Arbitrary JSON metadata for the node. */
    metadata: Scalars['JSON']['output']
    /** Node type discriminator: `folder` or `template`. */
    nodeType: Scalars['String']['output']
    /** Fractional index string for sibling ordering, computed client-side. */
    orderIndex: Scalars['String']['output']
    /** Reads a single `TemplateTree` that is related to this `TemplateTree`. */
    parent?: Maybe<TemplateTree>
    /** Reference to the parent node. Null for root-level nodes. */
    parentId?: Maybe<Scalars['UUID']['output']>
    /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
    path: Scalars['LTree']['output']
    /** Unique identifier for the template tree node. */
    rowId: Scalars['UUID']['output']
    /** URL-friendly identifier, unique among siblings. */
    slug: Scalars['String']['output']
    /** Materialized slug path for template resolution. Managed automatically by tree operations. */
    slugPath: Scalars['LTree']['output']
    /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
    sortPath: Scalars['String']['output']
    updatedAt: Scalars['Datetime']['output']
    /** User who last modified this node. */
    updatedBy?: Maybe<Scalars['String']['output']>
  }

/** A hierarchical tree for organizing page templates. */
export type TemplateChildTemplateTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<TemplateTreeCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<TemplateTreeOrderBy>>
}

/** A hierarchical tree for organizing page templates. */
export type TemplateFolder = Node &
  TemplateTree & {
    __typename?: 'TemplateFolder'
    /** Reads and enables pagination through a set of `TemplateTree`. */
    childTemplateTrees: TemplateTreeConnection
    createdAt: Scalars['Datetime']['output']
    /** User who created this node. */
    createdBy?: Maybe<Scalars['String']['output']>
    /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
    id: Scalars['ID']['output']
    /** Arbitrary JSON metadata for the node. */
    metadata: Scalars['JSON']['output']
    /** Node type discriminator: `folder` or `template`. */
    nodeType: Scalars['String']['output']
    /** Fractional index string for sibling ordering, computed client-side. */
    orderIndex: Scalars['String']['output']
    /** Reads a single `TemplateTree` that is related to this `TemplateTree`. */
    parent?: Maybe<TemplateTree>
    /** Reference to the parent node. Null for root-level nodes. */
    parentId?: Maybe<Scalars['UUID']['output']>
    /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
    path: Scalars['LTree']['output']
    /** Unique identifier for the template tree node. */
    rowId: Scalars['UUID']['output']
    /** URL-friendly identifier, unique among siblings. */
    slug: Scalars['String']['output']
    /** Materialized slug path for template resolution. Managed automatically by tree operations. */
    slugPath: Scalars['LTree']['output']
    /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
    sortPath: Scalars['String']['output']
    updatedAt: Scalars['Datetime']['output']
    /** User who last modified this node. */
    updatedBy?: Maybe<Scalars['String']['output']>
  }

/** A hierarchical tree for organizing page templates. */
export type TemplateFolderChildTemplateTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  condition?: InputMaybe<TemplateTreeCondition>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
  orderBy?: InputMaybe<Array<TemplateTreeOrderBy>>
}

/** A hierarchical tree for organizing page templates. */
export type TemplateTree = {
  /** Reads and enables pagination through a set of `TemplateTree`. */
  childTemplateTrees: TemplateTreeConnection
  createdAt: Scalars['Datetime']['output']
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output']
  /** Arbitrary JSON metadata for the node. */
  metadata: Scalars['JSON']['output']
  /** Node type discriminator: `folder` or `template`. */
  nodeType: Scalars['String']['output']
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output']
  /** Reads a single `TemplateTree` that is related to this `TemplateTree`. */
  parent?: Maybe<TemplateTree>
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>
  /** Materialized path using node IDs for fast ancestor/descendant queries (ltree). */
  path: Scalars['LTree']['output']
  /** Unique identifier for the template tree node. */
  rowId: Scalars['UUID']['output']
  /** URL-friendly identifier, unique among siblings. */
  slug: Scalars['String']['output']
  /** Materialized slug path for template resolution. Managed automatically by tree operations. */
  slugPath: Scalars['LTree']['output']
  /** Materialized depth-first sort key for stable tree ordering. Managed automatically by tree operations. */
  sortPath: Scalars['String']['output']
  updatedAt: Scalars['Datetime']['output']
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>
}

/** A hierarchical tree for organizing page templates. */
export type TemplateTreeChildTemplateTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>
  before?: InputMaybe<Scalars['Cursor']['input']>
  first?: InputMaybe<Scalars['Int']['input']>
  last?: InputMaybe<Scalars['Int']['input']>
  offset?: InputMaybe<Scalars['Int']['input']>
}

/**
 * A condition to be used against `TemplateTree` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type TemplateTreeCondition = {
  /** Checks for equality with the object’s `orderIndex` field. */
  orderIndex?: InputMaybe<Scalars['String']['input']>
  /** Checks for equality with the object’s `parentId` field. */
  parentId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `path` field. */
  path?: InputMaybe<Scalars['LTree']['input']>
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>
  /** Checks for equality with the object’s `slug` field. */
  slug?: InputMaybe<Scalars['String']['input']>
  /** Checks for equality with the object’s `slugPath` field. */
  slugPath?: InputMaybe<Scalars['LTree']['input']>
  /** Checks for equality with the object’s `sortPath` field. */
  sortPath?: InputMaybe<Scalars['String']['input']>
}

/** A connection to a list of `TemplateTree` values. */
export type TemplateTreeConnection = {
  __typename?: 'TemplateTreeConnection'
  /** A list of edges which contains the `TemplateTree` and cursor to aid in pagination. */
  edges: Array<Maybe<TemplateTreeEdge>>
  /** A list of `TemplateTree` objects. */
  nodes: Array<Maybe<TemplateTree>>
  /** Information to aid in pagination. */
  pageInfo: PageInfo
  /** The count of *all* `TemplateTree` you could get from the connection. */
  totalCount: Scalars['Int']['output']
}

/** A `TemplateTree` edge in the connection. */
export type TemplateTreeEdge = {
  __typename?: 'TemplateTreeEdge'
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>
  /** The `TemplateTree` at the end of the edge. */
  node?: Maybe<TemplateTree>
}

/** Methods to use when ordering `TemplateTree`. */
export enum TemplateTreeOrderBy {
  Natural = 'NATURAL',
  OrderIndexAsc = 'ORDER_INDEX_ASC',
  OrderIndexDesc = 'ORDER_INDEX_DESC',
  ParentIdAsc = 'PARENT_ID_ASC',
  ParentIdDesc = 'PARENT_ID_DESC',
  PathAsc = 'PATH_ASC',
  PathDesc = 'PATH_DESC',
  PrimaryKeyAsc = 'PRIMARY_KEY_ASC',
  PrimaryKeyDesc = 'PRIMARY_KEY_DESC',
  RowIdAsc = 'ROW_ID_ASC',
  RowIdDesc = 'ROW_ID_DESC',
  SlugAsc = 'SLUG_ASC',
  SlugDesc = 'SLUG_DESC',
  SlugPathAsc = 'SLUG_PATH_ASC',
  SlugPathDesc = 'SLUG_PATH_DESC',
  SortPathAsc = 'SORT_PATH_ASC',
  SortPathDesc = 'SORT_PATH_DESC',
}

/** All input for the `unpublishDocument` mutation. */
export type UnpublishDocumentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>
}

/** The output of our `unpublishDocument` mutation. */
export type UnpublishDocumentPayload = {
  __typename?: 'UnpublishDocumentPayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** An edge for our `Document`. May be used by Relay 1. */
  documentEdge?: Maybe<DocumentEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
  result?: Maybe<Document>
}

/** The output of our `unpublishDocument` mutation. */
export type UnpublishDocumentPayloadDocumentEdgeArgs = {
  orderBy?: Array<DocumentOrderBy>
}

/** All input for the `updateDocumentById` mutation. */
export type UpdateDocumentByIdInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** The globally unique `ID` which will identify a single `Document` to be updated. */
  id: Scalars['ID']['input']
  /** An object where the defined keys will be set on the `Document` being updated. */
  patch: DocumentPatch
}

/** All input for the `updateDocument` mutation. */
export type UpdateDocumentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** An object where the defined keys will be set on the `Document` being updated. */
  patch: DocumentPatch
  rowId: Scalars['UUID']['input']
}

/** The output of our update `Document` mutation. */
export type UpdateDocumentPayload = {
  __typename?: 'UpdateDocumentPayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** The `Document` that was updated by this mutation. */
  document?: Maybe<Document>
  /** An edge for our `Document`. May be used by Relay 1. */
  documentEdge?: Maybe<DocumentEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
}

/** The output of our update `Document` mutation. */
export type UpdateDocumentPayloadDocumentEdgeArgs = {
  orderBy?: Array<DocumentOrderBy>
}

/** All input for the `updateDocumentTreeById` mutation. */
export type UpdateDocumentTreeByIdInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** The globally unique `ID` which will identify a single `DocumentTree` to be updated. */
  id: Scalars['ID']['input']
  /** An object where the defined keys will be set on the `DocumentTree` being updated. */
  patch: DocumentTreePatch
}

/** All input for the `updateDocumentTreeByParentIdAndSlug` mutation. */
export type UpdateDocumentTreeByParentIdAndSlugInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** Reference to the parent node. Null for root-level nodes. */
  parentId: Scalars['UUID']['input']
  /** An object where the defined keys will be set on the `DocumentTree` being updated. */
  patch: DocumentTreePatch
  /** URL-friendly identifier, unique among siblings (e.g. `about-us`). */
  slug: Scalars['String']['input']
}

/** All input for the `updateDocumentTree` mutation. */
export type UpdateDocumentTreeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>
  /** An object where the defined keys will be set on the `DocumentTree` being updated. */
  patch: DocumentTreePatch
  /** Unique identifier for the tree node. */
  rowId: Scalars['UUID']['input']
}

/** The output of our update `DocumentTree` mutation. */
export type UpdateDocumentTreePayload = {
  __typename?: 'UpdateDocumentTreePayload'
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>
  /** The `DocumentTree` that was updated by this mutation. */
  documentTree?: Maybe<DocumentTree>
  /** An edge for our `DocumentTree`. May be used by Relay 1. */
  documentTreeEdge?: Maybe<DocumentTreeEdge>
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>
}

/** The output of our update `DocumentTree` mutation. */
export type UpdateDocumentTreePayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>
}

export type FetchSubtreeQueryVariables = Exact<{
  rootId?: InputMaybe<Scalars['UUID']['input']>
}>

export type FetchSubtreeQuery = {
  __typename?: 'Query'
  fetchSubtree?: {
    __typename?: 'DocumentTreeConnection'
    nodes: Array<{
      __typename?: 'DocumentTree'
      rowId: string
      parentId?: string | null
      slug: string
      slugPath: string
      orderIndex: string
      sortPath: string
      metadata: unknown
      documentId?: string | null
    } | null>
  } | null
}

export type AddTreeNodeMutationVariables = Exact<{
  parentId?: InputMaybe<Scalars['UUID']['input']>
  slug: Scalars['String']['input']
  orderIndex?: InputMaybe<Scalars['String']['input']>
  metadata?: InputMaybe<Scalars['JSON']['input']>
  documentId?: InputMaybe<Scalars['UUID']['input']>
}>

export type AddTreeNodeMutation = {
  __typename?: 'Mutation'
  addTreeNode?: {
    __typename?: 'AddTreeNodePayload'
    result?: {
      __typename?: 'DocumentTree'
      rowId: string
      parentId?: string | null
      slug: string
      slugPath: string
      orderIndex: string
      sortPath: string
      metadata: unknown
      documentId?: string | null
    } | null
  } | null
}

export type MoveTreeNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input']
  newParentId?: InputMaybe<Scalars['UUID']['input']>
  newOrderIndex?: InputMaybe<Scalars['String']['input']>
}>

export type MoveTreeNodeMutation = {
  __typename?: 'Mutation'
  moveTreeNode?: {
    __typename?: 'MoveTreeNodePayload'
    result?: {
      __typename?: 'DocumentTree'
      rowId: string
      parentId?: string | null
      slug: string
      slugPath: string
      orderIndex: string
      sortPath: string
      metadata: unknown
      documentId?: string | null
    } | null
  } | null
}

export type ReorderTreeNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input']
  newOrderIndex: Scalars['String']['input']
}>

export type ReorderTreeNodeMutation = {
  __typename?: 'Mutation'
  reorderTreeNode?: {
    __typename?: 'ReorderTreeNodePayload'
    result?: {
      __typename?: 'DocumentTree'
      rowId: string
      orderIndex: string
      sortPath: string
    } | null
  } | null
}

export type DeleteTreeNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input']
}>

export type DeleteTreeNodeMutation = {
  __typename?: 'Mutation'
  deleteTreeNode?: {
    __typename?: 'DeleteTreeNodePayload'
    result?: string | null
  } | null
}

export const FetchSubtreeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'query',
      name: { kind: 'Name', value: 'FetchSubtree' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'rootId' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'fetchSubtree' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'pRootId' },
                value: {
                  kind: 'Variable',
                  name: { kind: 'Name', value: 'rootId' },
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'nodes' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'rowId' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'parentId' },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'slugPath' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'orderIndex' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'sortPath' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'metadata' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'documentId' },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<FetchSubtreeQuery, FetchSubtreeQueryVariables>
export const AddTreeNodeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'AddTreeNode' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'parentId' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
        },
        {
          kind: 'VariableDefinition',
          variable: { kind: 'Variable', name: { kind: 'Name', value: 'slug' } },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'String' },
            },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'orderIndex' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'metadata' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'JSON' } },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'documentId' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'addTreeNode' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'ObjectValue',
                  fields: [
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'pParentId' },
                      value: {
                        kind: 'Variable',
                        name: { kind: 'Name', value: 'parentId' },
                      },
                    },
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'pSlug' },
                      value: {
                        kind: 'Variable',
                        name: { kind: 'Name', value: 'slug' },
                      },
                    },
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'pOrderIndex' },
                      value: {
                        kind: 'Variable',
                        name: { kind: 'Name', value: 'orderIndex' },
                      },
                    },
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'pMetadata' },
                      value: {
                        kind: 'Variable',
                        name: { kind: 'Name', value: 'metadata' },
                      },
                    },
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'pDocumentId' },
                      value: {
                        kind: 'Variable',
                        name: { kind: 'Name', value: 'documentId' },
                      },
                    },
                  ],
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'result' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'rowId' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'parentId' },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'slugPath' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'orderIndex' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'sortPath' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'metadata' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'documentId' },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<AddTreeNodeMutation, AddTreeNodeMutationVariables>
export const MoveTreeNodeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'MoveTreeNode' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'nodeId' },
          },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'newParentId' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'newOrderIndex' },
          },
          type: { kind: 'NamedType', name: { kind: 'Name', value: 'String' } },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'moveTreeNode' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'ObjectValue',
                  fields: [
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'pNodeId' },
                      value: {
                        kind: 'Variable',
                        name: { kind: 'Name', value: 'nodeId' },
                      },
                    },
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'pNewParentId' },
                      value: {
                        kind: 'Variable',
                        name: { kind: 'Name', value: 'newParentId' },
                      },
                    },
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'pNewOrderIndex' },
                      value: {
                        kind: 'Variable',
                        name: { kind: 'Name', value: 'newOrderIndex' },
                      },
                    },
                  ],
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'result' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'rowId' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'parentId' },
                      },
                      { kind: 'Field', name: { kind: 'Name', value: 'slug' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'slugPath' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'orderIndex' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'sortPath' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'metadata' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'documentId' },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  MoveTreeNodeMutation,
  MoveTreeNodeMutationVariables
>
export const ReorderTreeNodeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'ReorderTreeNode' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'nodeId' },
          },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'newOrderIndex' },
          },
          type: {
            kind: 'NonNullType',
            type: {
              kind: 'NamedType',
              name: { kind: 'Name', value: 'String' },
            },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'reorderTreeNode' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'ObjectValue',
                  fields: [
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'pNodeId' },
                      value: {
                        kind: 'Variable',
                        name: { kind: 'Name', value: 'nodeId' },
                      },
                    },
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'pNewOrderIndex' },
                      value: {
                        kind: 'Variable',
                        name: { kind: 'Name', value: 'newOrderIndex' },
                      },
                    },
                  ],
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                {
                  kind: 'Field',
                  name: { kind: 'Name', value: 'result' },
                  selectionSet: {
                    kind: 'SelectionSet',
                    selections: [
                      { kind: 'Field', name: { kind: 'Name', value: 'rowId' } },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'orderIndex' },
                      },
                      {
                        kind: 'Field',
                        name: { kind: 'Name', value: 'sortPath' },
                      },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  ReorderTreeNodeMutation,
  ReorderTreeNodeMutationVariables
>
export const DeleteTreeNodeDocument = {
  kind: 'Document',
  definitions: [
    {
      kind: 'OperationDefinition',
      operation: 'mutation',
      name: { kind: 'Name', value: 'DeleteTreeNode' },
      variableDefinitions: [
        {
          kind: 'VariableDefinition',
          variable: {
            kind: 'Variable',
            name: { kind: 'Name', value: 'nodeId' },
          },
          type: {
            kind: 'NonNullType',
            type: { kind: 'NamedType', name: { kind: 'Name', value: 'UUID' } },
          },
        },
      ],
      selectionSet: {
        kind: 'SelectionSet',
        selections: [
          {
            kind: 'Field',
            name: { kind: 'Name', value: 'deleteTreeNode' },
            arguments: [
              {
                kind: 'Argument',
                name: { kind: 'Name', value: 'input' },
                value: {
                  kind: 'ObjectValue',
                  fields: [
                    {
                      kind: 'ObjectField',
                      name: { kind: 'Name', value: 'pNodeId' },
                      value: {
                        kind: 'Variable',
                        name: { kind: 'Name', value: 'nodeId' },
                      },
                    },
                  ],
                },
              },
            ],
            selectionSet: {
              kind: 'SelectionSet',
              selections: [
                { kind: 'Field', name: { kind: 'Name', value: 'result' } },
              ],
            },
          },
        ],
      },
    },
  ],
} as unknown as DocumentNode<
  DeleteTreeNodeMutation,
  DeleteTreeNodeMutationVariables
>

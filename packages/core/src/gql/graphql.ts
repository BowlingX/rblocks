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
  /**
   * A signed eight-byte integer. The upper big integer values are greater than the
   * max value for a JavaScript number. Therefore all big integers will be output as
   * strings and not numbers.
   */
  BigInt: { input: string; output: string; }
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

export type AbortAssetUploadPayload = {
  __typename?: 'AbortAssetUploadPayload';
  asset?: Maybe<Asset>;
};

export type AcceptedAssetType = {
  __typename?: 'AcceptedAssetType';
  /** Largest accepted upload of this type, in bytes. */
  maxBytes: Scalars['BigInt']['output'];
  mimeType: Scalars['String']['output'];
};

/** `machine` for an OAuth machine client acting as itself, `user` for a person. */
export type ActorKind =
  | 'machine'
  | 'user';

/** All input for the `addAssetNode` mutation. */
export type AddAssetNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pAssetId?: InputMaybe<Scalars['UUID']['input']>;
  pName?: InputMaybe<Scalars['String']['input']>;
  pNodeType?: InputMaybe<AssetTreeNodeType>;
  pOrderIndex?: InputMaybe<Scalars['String']['input']>;
  pParentId?: InputMaybe<Scalars['UUID']['input']>;
  pSlug?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `addAssetNode` mutation. */
export type AddAssetNodePayload = {
  __typename?: 'AddAssetNodePayload';
  /** An edge for our `AssetTree`. May be used by Relay 1. */
  assetTreeEdge?: Maybe<AssetTreeEdge>;
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<AssetTree>;
};


/** The output of our `addAssetNode` mutation. */
export type AddAssetNodePayloadAssetTreeEdgeArgs = {
  orderBy?: Array<AssetTreeOrderBy>;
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

/** A media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata. */
export type Asset = {
  /** Alternative text. Seeded by the classifier when empty; user edits are never overwritten. */
  altText?: Maybe<Scalars['String']['output']>;
  /** Reads and enables pagination through a set of `AssetTree`. */
  assetTrees: AssetTreeConnection;
  /** Caption shown with the asset wherever a placement displays one. Null when the asset has no caption. */
  caption?: Maybe<Scalars['String']['output']>;
  /** Media category discriminating the concrete asset type. Fixed at upload start. */
  category: AssetCategory;
  /** Classifier model. Null when not classified. */
  classificationModel?: Maybe<Scalars['String']['output']>;
  /** Classifier provider (e.g. `anthropic`). Null when not classified. */
  classificationProvider?: Maybe<Scalars['String']['output']>;
  /** Progress of the automatic alt-text/tag classification. */
  classificationStatus: AssetClassificationStatus;
  /** When classification completed. Null when not classified. */
  classifiedAt?: Maybe<Scalars['Datetime']['output']>;
  /** MIME type. Declared at upload start, replaced by the server-detected type during processing. */
  contentType: Scalars['String']['output'];
  /** When the upload was started. */
  createdAt: Scalars['Datetime']['output'];
  /** User who started the upload. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** App-defined metadata as JSON, stored verbatim (max 64 KiB). */
  customMetadata: Scalars['JSON']['output'];
  /** Soft-delete marker set when the last tree node is removed; cleared on re-link. Purged after the retention window. */
  deletedAt?: Maybe<Scalars['Datetime']['output']>;
  /** Stable public URL of the original file, streamed through the backend. Null until the upload is verified or when storage is not configured. */
  downloadUrl?: Maybe<Scalars['String']['output']>;
  /** Machine-readable failure reason. Null unless `failed`. */
  errorReason?: Maybe<AssetErrorReason>;
  /** Storage ETag captured at finalize. Null until verified. */
  etag?: Maybe<Scalars['String']['output']>;
  /** Human-readable highlights from the file's embedded metadata. Null before processing or when the file carries no recognizable photo tags. */
  exif?: Maybe<AssetExif>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Original client filename, for display and downloads only. */
  originalFilename: Scalars['String']['output'];
  /** Signed rendition URL sized for detail previews (WebP). Null unless the asset is a ready image and image delivery is configured. */
  previewUrl?: Maybe<Scalars['String']['output']>;
  /** Unique identifier of the asset, used as the upload key. */
  rowId: Scalars['UUID']['output'];
  /** Byte size verified at finalize. Null until verified. */
  sizeBytes?: Maybe<Scalars['BigInt']['output']>;
  /** Lifecycle state of the upload pipeline. */
  state: AssetState;
  /** Search tags. Seeded by the classifier when empty, user-editable. */
  tags: Array<Maybe<Scalars['String']['output']>>;
  /** Signed rendition URL sized for gallery tiles (WebP). Null unless the asset is a ready image and image delivery is configured. */
  thumbnailUrl?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified the asset. */
  updatedBy?: Maybe<Scalars['String']['output']>;
  /** Reads and enables pagination through a set of `ContentRef`. */
  usages: ContentRefConnection;
  /** Whether delivered renditions of this image carry the watermark unless a placement switches it; the public download and the library previews always follow it. Ignored for videos and files. */
  watermark: Scalars['Boolean']['output'];
  /** Where the watermark sits. Null uses the configured default position; a position the server does not allow falls back to it as well. */
  watermarkPosition?: Maybe<AssetAnchor>;
};


/** A media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata. */
export type AssetAssetTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


/** A media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata. */
export type AssetUsagesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};

/** A compass point on the edge of an image, where the watermark is placed. */
export type AssetAnchor =
  | 'e'
  | 'n'
  | 'ne'
  | 'nw'
  | 's'
  | 'se'
  | 'sw'
  | 'w';

/** Media category of an asset, fixed at upload start. */
export type AssetCategory =
  | 'image'
  | 'other'
  | 'video';

export type AssetChangedPayload = {
  __typename?: 'AssetChangedPayload';
  asset?: Maybe<Asset>;
  event: Scalars['String']['output'];
  id?: Maybe<Scalars['UUID']['output']>;
};

/** Progress of the automatic classification. `skipped` when no classifier is configured or the type is not classifiable. */
export type AssetClassificationStatus =
  | 'completed'
  | 'failed'
  | 'pending'
  | 'skipped';

/** A condition to be used against `Asset` object types. All fields are tested for equality and combined with a logical ‘and.’ */
export type AssetCondition = {
  /** Checks for equality with the object’s `category` field. */
  category?: InputMaybe<AssetCategory>;
  /** Checks for equality with the object’s `contentType` field. */
  contentType?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `deletedAt` field. */
  deletedAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
};

/** A connection to a list of `Asset` values. */
export type AssetConnection = {
  __typename?: 'AssetConnection';
  /** A list of edges which contains the `Asset` and cursor to aid in pagination. */
  edges: Array<Maybe<AssetEdge>>;
  /** A list of `Asset` objects. */
  nodes: Array<Maybe<Asset>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `Asset` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

export type AssetDeliveryRequest = {
  /** Id of the asset to resolve. */
  id: Scalars['UUID']['input'];
  /**
   * Per-placement imgproxy options (e.g. `c:0.5:0:fp:0.25:0.5/rot:90`)
   * plus an optional watermark override (`wmp:off`, `wmp:on`,
   * `wmp:on:<anchor>` or `wmp:<anchor>`; without it the asset decides),
   * applied after `image.transform` and validated against the same
   * allowlist. Echoed back on the row, so one asset can be requested
   * several times with different edits and each result paired with its
   * request. A request with invalid options is skipped.
   */
  transform?: InputMaybe<Scalars['String']['input']>;
};

export type AssetDeliveryRow = {
  __typename?: 'AssetDeliveryRow';
  /** Alternative text as stored on the asset. Null when unset. */
  altText?: Maybe<Scalars['String']['output']>;
  /** Caption as stored on the asset. Null when unset. */
  caption?: Maybe<Scalars['String']['output']>;
  /** App-defined metadata JSON stored on the asset. */
  customMetadata?: Maybe<Scalars['JSON']['output']>;
  /**
   * Stable public download URL of the original file. Null until the upload
   * is verified or when storage is not configured.
   */
  downloadUrl?: Maybe<Scalars['String']['output']>;
  /** Intrinsic pixel height. Null for non-images or before processing. */
  height?: Maybe<Scalars['Int']['output']>;
  id: Scalars['UUID']['output'];
  /** Media category of the asset (image, video or other). */
  kind: AssetCategory;
  /** Detected MIME type. Null before processing. */
  mimeType?: Maybe<Scalars['String']['output']>;
  /**
   * One imgproxy-signed rendition URL per requested width, ascending. Empty
   * unless the asset is a ready image and image delivery is configured.
   */
  sources: Array<AssetDeliverySource>;
  /**
   * Default (largest) imgproxy-signed rendition URL. Null unless the asset
   * is a ready image and image delivery is configured.
   */
  src?: Maybe<Scalars['String']['output']>;
  /** Base64 ThumbHash placeholder. Null before processing. */
  thumbhash?: Maybe<Scalars['String']['output']>;
  /**
   * The `transform` of the request that produced this row, echoed
   * verbatim. Null when it carried none.
   */
  transform?: Maybe<Scalars['String']['output']>;
  /** Intrinsic pixel width. Null for non-images or before processing. */
  width?: Maybe<Scalars['Int']['output']>;
};

export type AssetDeliverySource = {
  __typename?: 'AssetDeliverySource';
  /** Imgproxy-signed URL for this width. Safe to embed in public pages. */
  url: Scalars['String']['output'];
  /** Target width in pixels of this rendition. */
  width: Scalars['Int']['output'];
};

/** A `Asset` edge in the connection. */
export type AssetEdge = {
  __typename?: 'AssetEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `Asset` at the end of the edge. */
  node?: Maybe<Asset>;
};

/**
 * Why an asset entered the `failed` state: the uploaded bytes exceeded the size
 * limit, the file content did not match its declared type, or processing crashed
 * (`processing_error` is retryable).
 */
export type AssetErrorReason =
  | 'mime_mismatch'
  | 'processing_error'
  | 'too_large';

export type AssetExif = {
  __typename?: 'AssetExif';
  /** Aperture as an f-number, e.g. "f/1.4". */
  aperture?: Maybe<Scalars['String']['output']>;
  /** Camera make and model, e.g. "FUJIFILM X-T5". */
  camera?: Maybe<Scalars['String']['output']>;
  /**
   * Capture timestamp as recorded by the camera, without timezone
   * normalization. Clients format it for display.
   */
  capturedAt?: Maybe<Scalars['String']['output']>;
  /** Exposure time, e.g. "1/250 s". */
  exposure?: Maybe<Scalars['String']['output']>;
  /** Focal length, e.g. "23.0 mm". */
  focalLength?: Maybe<Scalars['String']['output']>;
  /** ISO sensitivity, e.g. "320". */
  iso?: Maybe<Scalars['String']['output']>;
  /** Lens model, e.g. "XF23mmF1.4 R". */
  lens?: Maybe<Scalars['String']['output']>;
};

/** A hierarchical tree for organizing media assets. Tree position is independent of the storage key. */
export type AssetFolder = AssetTree & Node & {
  __typename?: 'AssetFolder';
  /** Reads and enables pagination through a set of `AssetTree`. */
  childAssetTrees: AssetTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the asset or folder. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `asset`. */
  nodeType: AssetTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `AssetTree` that is related to this `AssetTree`. */
  parent?: Maybe<AssetTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Hierarchical path identifier for tree traversal. */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the asset tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings. Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Slug path for asset resolution (URL-form, `/`-separated). */
  slugPath: Scalars['String']['output'];
  /** Sort key for stable tree ordering. */
  sortPath: Scalars['String']['output'];
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
};


/** A hierarchical tree for organizing media assets. Tree position is independent of the storage key. */
export type AssetFolderChildAssetTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<AssetTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<AssetTreeOrderBy>>;
};

/** Sort field for the asset gallery listing. `natural` follows the tree order (sibling order indexes). */
export type AssetGallerySort =
  | 'content_type'
  | 'created_at'
  | 'name'
  | 'natural'
  | 'size';

/** A hierarchical tree for organizing media assets. Tree position is independent of the storage key. */
export type AssetNode = AssetTree & Node & {
  __typename?: 'AssetNode';
  /** Reads a single `Asset` that is related to this `AssetTree`. */
  asset?: Maybe<Asset>;
  /** Reference to the asset. Required for asset nodes, null for folders. */
  assetId?: Maybe<Scalars['UUID']['output']>;
  /** Reads and enables pagination through a set of `AssetTree`. */
  childAssetTrees: AssetTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the asset or folder. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `asset`. */
  nodeType: AssetTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `AssetTree` that is related to this `AssetTree`. */
  parent?: Maybe<AssetTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Hierarchical path identifier for tree traversal. */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the asset tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings. Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Slug path for asset resolution (URL-form, `/`-separated). */
  slugPath: Scalars['String']['output'];
  /** Sort key for stable tree ordering. */
  sortPath: Scalars['String']['output'];
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
};


/** A hierarchical tree for organizing media assets. Tree position is independent of the storage key. */
export type AssetNodeChildAssetTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<AssetTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<AssetTreeOrderBy>>;
};

/** Methods to use when ordering `Asset`. */
export type AssetOrderBy =
  | 'CREATED_AT_ASC'
  | 'CREATED_AT_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC';

/** One thing a document variant or a collection item references, typed by what it points at. Maintained by the server from the content; read it through `DocumentVariant.references`, `CollectionItem.references` and the `usages` of assets, documents and items. */
export type AssetReference = ContentRef & Node & {
  __typename?: 'AssetReference';
  /** Reads a single `Asset` that is related to this `ContentRef`. */
  asset?: Maybe<Asset>;
  /** The referenced asset. Null for other kinds. */
  assetId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** True while the draft holds the reference. */
  inDraft: Scalars['Boolean']['output'];
  /** True while the live content holds the reference. The only rows visible with `content_read_published` alone. */
  inPublished: Scalars['Boolean']['output'];
  /** Reference type discriminator: `symbol`, `asset`, `link` or `item`. */
  kind: ReferenceKind;
  rowId: Scalars['UUID']['output'];
  /** Reads a single `CollectionItem` that is related to this `ContentRef`. */
  sourceItem?: Maybe<CollectionItem>;
  /** The collection item whose data holds the reference. Null when a variant holds it. */
  sourceItemId?: Maybe<Scalars['UUID']['output']>;
  /** Reads a single `DocumentVariant` that is related to this `ContentRef`. */
  variant?: Maybe<DocumentVariant>;
  /** The variant whose content holds the reference. Null when a collection item holds it. */
  variantId?: Maybe<Scalars['UUID']['output']>;
};

/** Upload lifecycle: `pending` → `uploaded` → `processing` → `ready` or `failed`; `expired` marks reaped stale uploads. */
export type AssetState =
  | 'expired'
  | 'failed'
  | 'pending'
  | 'processing'
  | 'ready'
  | 'uploaded';

/** A hierarchical tree for organizing media assets. Tree position is independent of the storage key. */
export type AssetTree = {
  /** Reads and enables pagination through a set of `AssetTree`. */
  childAssetTrees: AssetTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the asset or folder. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `asset`. */
  nodeType: AssetTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `AssetTree` that is related to this `AssetTree`. */
  parent?: Maybe<AssetTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Hierarchical path identifier for tree traversal. */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the asset tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings. Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Slug path for asset resolution (URL-form, `/`-separated). */
  slugPath: Scalars['String']['output'];
  /** Sort key for stable tree ordering. */
  sortPath: Scalars['String']['output'];
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
};


/** A hierarchical tree for organizing media assets. Tree position is independent of the storage key. */
export type AssetTreeChildAssetTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};

export type AssetTreeChangedPayload = {
  __typename?: 'AssetTreeChangedPayload';
  event: Scalars['String']['output'];
  id?: Maybe<Scalars['UUID']['output']>;
  row?: Maybe<AssetTree>;
};

/**
 * A condition to be used against `AssetTree` object types. All fields are tested
 * for equality and combined with a logical ‘and.’
 */
export type AssetTreeCondition = {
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

/** A connection to a list of `AssetTree` values. */
export type AssetTreeConnection = {
  __typename?: 'AssetTreeConnection';
  /** A list of edges which contains the `AssetTree` and cursor to aid in pagination. */
  edges: Array<Maybe<AssetTreeEdge>>;
  /** A list of `AssetTree` objects. */
  nodes: Array<Maybe<AssetTree>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `AssetTree` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `AssetTree` edge in the connection. */
export type AssetTreeEdge = {
  __typename?: 'AssetTreeEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `AssetTree` at the end of the edge. */
  node?: Maybe<AssetTree>;
};

export type AssetTreeNodeType =
  | 'asset'
  | 'folder';

/** Methods to use when ordering `AssetTree`. */
export type AssetTreeOrderBy =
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

export type AssetUploadConfig = {
  __typename?: 'AssetUploadConfig';
  acceptedTypes: Array<AcceptedAssetType>;
};

export type AssetUploadPart = {
  __typename?: 'AssetUploadPart';
  etag: Scalars['String']['output'];
  partNumber: Scalars['Int']['output'];
  size: Scalars['BigInt']['output'];
};

export type AssetUploadPartInput = {
  etag: Scalars['String']['input'];
  partNumber: Scalars['Int']['input'];
};

/** How the server watermarks images, the same for every asset. */
export type AssetWatermarkConfig = {
  __typename?: 'AssetWatermarkConfig';
  /** Whether watermarks are switched on. While false no rendition carries one, whatever an asset or a placement stores. */
  enabled: Scalars['Boolean']['output'];
  /** Position used unless the asset or a placement picks one of `positions`. */
  position: AssetAnchor;
  /** Positions an asset or a placement may move the watermark to. Any other position falls back to `position`. */
  positions: Array<AssetAnchor>;
};

export type AuditAction =
  | 'ASSET_CREATED'
  | 'ASSET_DELETED'
  | 'ASSET_METADATA_UPDATED'
  | 'ASSET_MOVED'
  | 'ASSET_RENAMED'
  | 'ASSET_UPDATED'
  | 'ASSET_UPLOADED'
  | 'AUTH_SETTINGS_UPDATED'
  | 'IDENTITY_PROVIDER_CREATED'
  | 'IDENTITY_PROVIDER_DELETED'
  | 'IDENTITY_PROVIDER_UPDATED'
  | 'INVITE_RESENT'
  | 'INVITE_REVOKED'
  | 'OAUTH_CLIENT_CREATED'
  | 'OAUTH_CLIENT_DELETED'
  | 'OAUTH_CLIENT_SECRET_ROTATED'
  | 'OAUTH_CLIENT_UPDATED'
  | 'OAUTH_CONSENT_GRANTED'
  | 'OAUTH_CONSENT_REVOKED'
  | 'PUBLISH_APPLIED'
  | 'PUBLISH_FAILED'
  | 'TEMPLATE_CREATED'
  | 'TEMPLATE_DELETED'
  | 'TEMPLATE_MOVED'
  | 'TEMPLATE_RENAMED'
  | 'TEMPLATE_UPDATED'
  | 'USER_BANNED'
  | 'USER_CREATED'
  | 'USER_DELETED'
  | 'USER_INVITED'
  | 'USER_ROLE_CHANGED'
  | 'USER_SESSIONS_REVOKED'
  | 'USER_UNBANNED'
  | 'VARIANT_CREATED'
  | 'VARIANT_DELETED'
  | 'VARIANT_UPDATED';

/** Detail data for administration audit entries. Targets are plain ids so the row outlives the deleted user, client or provider. */
export type AuditAdminDetail = AuditLog & Node & {
  __typename?: 'AuditAdminDetail';
  /** The action that was performed. */
  action: AuditAction;
  /** The OAuth client the action went through: an app acting for the user, or a machine client acting as itself. Null for first-party sessions, the ops CLI and system actions. */
  clientId?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['Datetime']['output'];
  /** Action-specific summary such as the previous and new role. Null when the action carries no extra data. */
  detail?: Maybe<Scalars['JSON']['output']>;
  /** For publish-entity rows: the `Publish` row id. For template rows: the `TemplateTree` row id. For asset tree rows: the `AssetTree` row id; for `ASSET_UPLOADED` and `ASSET_METADATA_UPDATED` rows: the `Asset` id. For variant rows: the `DocumentVariant` id. For admin rows: the audit row id itself, since users, clients and providers have text ids (see `AuditAdminDetail`). */
  entityId: Scalars['UUID']['output'];
  /** The type of entity that was affected. */
  entityType: AuditEntityType;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  rowId: Scalars['UUID']['output'];
  /** The affected OAuth client id. Null unless the action targets a client. */
  targetClientId?: Maybe<Scalars['String']['output']>;
  /** The affected identity provider id. Null unless the action targets a provider. */
  targetProviderId?: Maybe<Scalars['String']['output']>;
  /** The affected user. Null for client, provider and settings actions. */
  targetUserId?: Maybe<Scalars['String']['output']>;
  /** The user who performed this action. Null for the ops CLI. */
  user?: Maybe<UserProfile>;
  /** The user who performed the action. Null for system actions and for changes made with the ops CLI, which has no session. */
  userId?: Maybe<Scalars['String']['output']>;
};

/**
 * A condition to be used against `AuditAdminDetail` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type AuditAdminDetailCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `entityId` field. */
  entityId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `entityType` field. */
  entityType?: InputMaybe<AuditEntityType>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `targetUserId` field. */
  targetUserId?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `userId` field. */
  userId?: InputMaybe<Scalars['String']['input']>;
};

/** A connection to a list of `AuditAdminDetail` values. */
export type AuditAdminDetailConnection = {
  __typename?: 'AuditAdminDetailConnection';
  /** A list of edges which contains the `AuditAdminDetail` and cursor to aid in pagination. */
  edges: Array<Maybe<AuditAdminDetailEdge>>;
  /** A list of `AuditAdminDetail` objects. */
  nodes: Array<Maybe<AuditAdminDetail>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `AuditAdminDetail` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `AuditAdminDetail` edge in the connection. */
export type AuditAdminDetailEdge = {
  __typename?: 'AuditAdminDetailEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `AuditAdminDetail` at the end of the edge. */
  node?: Maybe<AuditAdminDetail>;
};

/** Methods to use when ordering `AuditAdminDetail`. */
export type AuditAdminDetailOrderBy =
  | 'CREATED_AT_ASC'
  | 'CREATED_AT_DESC'
  | 'ENTITY_ID_ASC'
  | 'ENTITY_ID_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'TARGET_USER_ID_ASC'
  | 'TARGET_USER_ID_DESC'
  | 'USER_ID_ASC'
  | 'USER_ID_DESC';

/** Detail data for asset tree direct-edit audit entries. Deletion rows are the source for `restoreDeletedAssetNode`. */
export type AuditAssetDetail = AuditLog & Node & {
  __typename?: 'AuditAssetDetail';
  /** The action that was performed. */
  action: AuditAction;
  /** The linked asset. Null for folder nodes. */
  assetId?: Maybe<Scalars['UUID']['output']>;
  /** The OAuth client the action went through: an app acting for the user, or a machine client acting as itself. Null for first-party sessions, the ops CLI and system actions. */
  clientId?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['Datetime']['output'];
  /** For publish-entity rows: the `Publish` row id. For template rows: the `TemplateTree` row id. For asset tree rows: the `AssetTree` row id; for `ASSET_UPLOADED` and `ASSET_METADATA_UPDATED` rows: the `Asset` id. For variant rows: the `DocumentVariant` id. For admin rows: the audit row id itself, since users, clients and providers have text ids (see `AuditAdminDetail`). */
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
  /** Sibling order of the node at the time of the action. */
  orderIndex?: Maybe<Scalars['String']['output']>;
  parentId?: Maybe<Scalars['UUID']['output']>;
  rowId: Scalars['UUID']['output'];
  slug?: Maybe<Scalars['String']['output']>;
  slugPath?: Maybe<Scalars['String']['output']>;
  /** The user who performed this action. Null for system actions. */
  user?: Maybe<UserProfile>;
  /** The user who performed the action. Null for system actions and for changes made with the ops CLI, which has no session. */
  userId?: Maybe<Scalars['String']['output']>;
};

/**
 * A condition to be used against `AuditAssetDetail` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type AuditAssetDetailCondition = {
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

/** A connection to a list of `AuditAssetDetail` values. */
export type AuditAssetDetailConnection = {
  __typename?: 'AuditAssetDetailConnection';
  /** A list of edges which contains the `AuditAssetDetail` and cursor to aid in pagination. */
  edges: Array<Maybe<AuditAssetDetailEdge>>;
  /** A list of `AuditAssetDetail` objects. */
  nodes: Array<Maybe<AuditAssetDetail>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `AuditAssetDetail` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `AuditAssetDetail` edge in the connection. */
export type AuditAssetDetailEdge = {
  __typename?: 'AuditAssetDetailEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `AuditAssetDetail` at the end of the edge. */
  node?: Maybe<AuditAssetDetail>;
};

/** Methods to use when ordering `AuditAssetDetail`. */
export type AuditAssetDetailOrderBy =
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

/** One entry of the unified audit timeline: `AuditLog` rows plus page, symbol and collection item changes derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`. */
export type AuditAssetEvent = AuditEvent & Node & {
  __typename?: 'AuditAssetEvent';
  action?: Maybe<AuditEventAction>;
  /** The user who performed the action. Null for system actions. */
  actor?: Maybe<UserProfile>;
  /** Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI. */
  actorUserId?: Maybe<Scalars['String']['output']>;
  /** The asset of an asset event. Null for folders and once the asset was purged. */
  asset?: Maybe<Asset>;
  /** The affected asset. Null for folders. */
  assetId?: Maybe<Scalars['UUID']['output']>;
  /** The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted. */
  assetNode?: Maybe<AssetTree>;
  /** The underlying `AuditLog` action. Null for page, symbol and collection item events, which have no audit row of their own. */
  auditAction?: Maybe<AuditAction>;
  /** The `AuditLog` row backing this event; for page, symbol and collection item events the row of the publish that applied them. Null while unpublished and once that row was pruned. */
  auditId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known. */
  name?: Maybe<Scalars['String']['output']>;
  /** The affected tree node. Null for content-only events on documents whose node is gone, and for asset upload and metadata events. */
  nodeId?: Maybe<Scalars['UUID']['output']>;
  /** `folder` or the tree's leaf kind (`document`, `symbol`, `template`, `asset`). */
  nodeType?: Maybe<Scalars['String']['output']>;
  /** When the change took effect. */
  occurredAt?: Maybe<Scalars['Datetime']['output']>;
  /** The live page tree node of a page event. Null once the node was deleted. */
  pageNode?: Maybe<DocumentTree>;
  /** The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned. */
  publishDetail?: Maybe<AuditPublishDetail>;
  /** The applied publish operation behind a page, symbol or collection item event. Null for other events. */
  publishOperation?: Maybe<PublishOperation>;
  /** The `AuditLog` row id, or the `PublishOperation` id for page, symbol and collection item events. */
  rowId: Scalars['UUID']['output'];
  /** Slug path of the tree node at the time of the event. Null for folders without one and once nothing is known. */
  slugPath?: Maybe<Scalars['String']['output']>;
  /** Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user's `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet. */
  summary?: Maybe<Scalars['JSON']['output']>;
  /** The live symbol tree node of a symbol event. Null once the node was deleted. */
  symbolNode?: Maybe<SymbolTree>;
  /** Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings. */
  targetId?: Maybe<Scalars['String']['output']>;
  targetKind?: Maybe<AuditTargetKind>;
  /** The affected user of a user or consent event. Null once the user was deleted. */
  targetUser?: Maybe<UserProfile>;
  /** The live template tree node of a template event. Null once the node was deleted. */
  templateNode?: Maybe<TemplateTree>;
  /** The variant of a variant or content event. Null once the variant was deleted. */
  variant?: Maybe<DocumentVariant>;
  /** The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is. */
  viaClient?: Maybe<OauthClientProfile>;
  /** The OAuth client the actor acted through. Null for first-party sessions and system actions, and for machine clients, which appear as the actor themselves. */
  viaClientId?: Maybe<Scalars['String']['output']>;
};

/** One entry of the unified audit timeline: `AuditLog` rows plus page, symbol and collection item changes derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`. */
export type AuditAuthSettingsEvent = AuditEvent & Node & {
  __typename?: 'AuditAuthSettingsEvent';
  action?: Maybe<AuditEventAction>;
  /** The user who performed the action. Null for system actions. */
  actor?: Maybe<UserProfile>;
  /** Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI. */
  actorUserId?: Maybe<Scalars['String']['output']>;
  /** The asset of an asset event. Null for folders and once the asset was purged. */
  asset?: Maybe<Asset>;
  /** The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted. */
  assetNode?: Maybe<AssetTree>;
  /** The underlying `AuditLog` action. Null for page, symbol and collection item events, which have no audit row of their own. */
  auditAction?: Maybe<AuditAction>;
  /** The `AuditLog` row backing this event; for page, symbol and collection item events the row of the publish that applied them. Null while unpublished and once that row was pruned. */
  auditId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known. */
  name?: Maybe<Scalars['String']['output']>;
  /** When the change took effect. */
  occurredAt?: Maybe<Scalars['Datetime']['output']>;
  /** The live page tree node of a page event. Null once the node was deleted. */
  pageNode?: Maybe<DocumentTree>;
  /** The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned. */
  publishDetail?: Maybe<AuditPublishDetail>;
  /** The applied publish operation behind a page, symbol or collection item event. Null for other events. */
  publishOperation?: Maybe<PublishOperation>;
  /** The `AuditLog` row id, or the `PublishOperation` id for page, symbol and collection item events. */
  rowId: Scalars['UUID']['output'];
  /** Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user's `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet. */
  summary?: Maybe<Scalars['JSON']['output']>;
  /** The live symbol tree node of a symbol event. Null once the node was deleted. */
  symbolNode?: Maybe<SymbolTree>;
  /** Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings. */
  targetId?: Maybe<Scalars['String']['output']>;
  targetKind?: Maybe<AuditTargetKind>;
  /** The affected user of a user or consent event. Null once the user was deleted. */
  targetUser?: Maybe<UserProfile>;
  /** The live template tree node of a template event. Null once the node was deleted. */
  templateNode?: Maybe<TemplateTree>;
  /** The variant of a variant or content event. Null once the variant was deleted. */
  variant?: Maybe<DocumentVariant>;
  /** The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is. */
  viaClient?: Maybe<OauthClientProfile>;
  /** The OAuth client the actor acted through. Null for first-party sessions and system actions, and for machine clients, which appear as the actor themselves. */
  viaClientId?: Maybe<Scalars['String']['output']>;
};

/** One entry of the unified audit timeline: `AuditLog` rows plus page, symbol and collection item changes derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`. */
export type AuditCollectionItemEvent = AuditEvent & Node & {
  __typename?: 'AuditCollectionItemEvent';
  action?: Maybe<AuditEventAction>;
  /** The user who performed the action. Null for system actions. */
  actor?: Maybe<UserProfile>;
  /** Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI. */
  actorUserId?: Maybe<Scalars['String']['output']>;
  /** The asset of an asset event. Null for folders and once the asset was purged. */
  asset?: Maybe<Asset>;
  /** The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted. */
  assetNode?: Maybe<AssetTree>;
  /** The underlying `AuditLog` action. Null for page, symbol and collection item events, which have no audit row of their own. */
  auditAction?: Maybe<AuditAction>;
  /** The `AuditLog` row backing this event; for page, symbol and collection item events the row of the publish that applied them. Null while unpublished and once that row was pruned. */
  auditId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known. */
  name?: Maybe<Scalars['String']['output']>;
  /** When the change took effect. */
  occurredAt?: Maybe<Scalars['Datetime']['output']>;
  /** The live page tree node of a page event. Null once the node was deleted. */
  pageNode?: Maybe<DocumentTree>;
  /** The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned. */
  publishDetail?: Maybe<AuditPublishDetail>;
  /** The publish this event belongs to. */
  publishId?: Maybe<Scalars['UUID']['output']>;
  /** The applied publish operation behind a page, symbol or collection item event. Null for other events. */
  publishOperation?: Maybe<PublishOperation>;
  /** The publish operation behind a page, symbol or collection item event. */
  publishOperationId?: Maybe<Scalars['UUID']['output']>;
  /** The `AuditLog` row id, or the `PublishOperation` id for page, symbol and collection item events. */
  rowId: Scalars['UUID']['output'];
  /** Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user's `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet. */
  summary?: Maybe<Scalars['JSON']['output']>;
  /** The live symbol tree node of a symbol event. Null once the node was deleted. */
  symbolNode?: Maybe<SymbolTree>;
  /** Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings. */
  targetId?: Maybe<Scalars['String']['output']>;
  targetKind?: Maybe<AuditTargetKind>;
  /** The affected user of a user or consent event. Null once the user was deleted. */
  targetUser?: Maybe<UserProfile>;
  /** The live template tree node of a template event. Null once the node was deleted. */
  templateNode?: Maybe<TemplateTree>;
  /** The variant of a variant or content event. Null once the variant was deleted. */
  variant?: Maybe<DocumentVariant>;
  /** The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is. */
  viaClient?: Maybe<OauthClientProfile>;
  /** The OAuth client the actor acted through. Null for first-party sessions and system actions, and for machine clients, which appear as the actor themselves. */
  viaClientId?: Maybe<Scalars['String']['output']>;
};

/**
 * Per-variant content + metadata diff captured at publish-apply time.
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
  /** The published or unpublished variant. */
  variantId: Scalars['UUID']['output'];
  /** Display name of the variant at publish time. Null when the variant was deleted before the audit was written. */
  variantName?: Maybe<Scalars['String']['output']>;
};

export type AuditEntityType =
  | 'admin'
  | 'asset'
  | 'publish'
  | 'template'
  | 'variant';

/** One entry of the unified audit timeline: `AuditLog` rows plus page, symbol and collection item changes derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`. */
export type AuditEvent = {
  action?: Maybe<AuditEventAction>;
  /** The user who performed the action. Null for system actions. */
  actor?: Maybe<UserProfile>;
  /** Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI. */
  actorUserId?: Maybe<Scalars['String']['output']>;
  /** The underlying `AuditLog` action. Null for page, symbol and collection item events, which have no audit row of their own. */
  auditAction?: Maybe<AuditAction>;
  /** The `AuditLog` row backing this event; for page, symbol and collection item events the row of the publish that applied them. Null while unpublished and once that row was pruned. */
  auditId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known. */
  name?: Maybe<Scalars['String']['output']>;
  /** When the change took effect. */
  occurredAt?: Maybe<Scalars['Datetime']['output']>;
  /** The `AuditLog` row id, or the `PublishOperation` id for page, symbol and collection item events. */
  rowId: Scalars['UUID']['output'];
  /** Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user's `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet. */
  summary?: Maybe<Scalars['JSON']['output']>;
  /** Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings. */
  targetId?: Maybe<Scalars['String']['output']>;
  targetKind?: Maybe<AuditTargetKind>;
  /** The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is. */
  viaClient?: Maybe<OauthClientProfile>;
  /** The OAuth client the actor acted through. Null for first-party sessions and system actions, and for machine clients, which appear as the actor themselves. */
  viaClientId?: Maybe<Scalars['String']['output']>;
};

/** What happened, normalised across target kinds so one filter covers the whole timeline. */
export type AuditEventAction =
  | 'banned'
  | 'consent_granted'
  | 'consent_revoked'
  | 'created'
  | 'deleted'
  | 'invite_resent'
  | 'invite_revoked'
  | 'invited'
  | 'moved'
  | 'publish_applied'
  | 'publish_failed'
  | 'published'
  | 'renamed'
  | 'role_changed'
  | 'secret_rotated'
  | 'sessions_revoked'
  | 'unbanned'
  | 'unpublished'
  | 'updated'
  | 'uploaded';

/** A connection to a list of `AuditEvent` values. */
export type AuditEventConnection = {
  __typename?: 'AuditEventConnection';
  /** A list of edges which contains the `AuditEvent` and cursor to aid in pagination. */
  edges: Array<Maybe<AuditEventEdge>>;
  /** A list of `AuditEvent` objects. */
  nodes: Array<Maybe<AuditEvent>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
};

/** A `AuditEvent` edge in the connection. */
export type AuditEventEdge = {
  __typename?: 'AuditEventEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `AuditEvent` at the end of the edge. */
  node?: Maybe<AuditEvent>;
};

/** Sort field for the audit timeline. `actor` orders by the acting user's name, system actions last. */
export type AuditEventSort =
  | 'action'
  | 'actor'
  | 'occurred_at'
  | 'target_kind';

/** One entry of the unified audit timeline: `AuditLog` rows plus page, symbol and collection item changes derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`. */
export type AuditIdentityProviderEvent = AuditEvent & Node & {
  __typename?: 'AuditIdentityProviderEvent';
  action?: Maybe<AuditEventAction>;
  /** The user who performed the action. Null for system actions. */
  actor?: Maybe<UserProfile>;
  /** Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI. */
  actorUserId?: Maybe<Scalars['String']['output']>;
  /** The asset of an asset event. Null for folders and once the asset was purged. */
  asset?: Maybe<Asset>;
  /** The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted. */
  assetNode?: Maybe<AssetTree>;
  /** The underlying `AuditLog` action. Null for page, symbol and collection item events, which have no audit row of their own. */
  auditAction?: Maybe<AuditAction>;
  /** The `AuditLog` row backing this event; for page, symbol and collection item events the row of the publish that applied them. Null while unpublished and once that row was pruned. */
  auditId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known. */
  name?: Maybe<Scalars['String']['output']>;
  /** When the change took effect. */
  occurredAt?: Maybe<Scalars['Datetime']['output']>;
  /** The live page tree node of a page event. Null once the node was deleted. */
  pageNode?: Maybe<DocumentTree>;
  /** The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned. */
  publishDetail?: Maybe<AuditPublishDetail>;
  /** The applied publish operation behind a page, symbol or collection item event. Null for other events. */
  publishOperation?: Maybe<PublishOperation>;
  /** The `AuditLog` row id, or the `PublishOperation` id for page, symbol and collection item events. */
  rowId: Scalars['UUID']['output'];
  /** Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user's `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet. */
  summary?: Maybe<Scalars['JSON']['output']>;
  /** The live symbol tree node of a symbol event. Null once the node was deleted. */
  symbolNode?: Maybe<SymbolTree>;
  /** Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings. */
  targetId?: Maybe<Scalars['String']['output']>;
  targetKind?: Maybe<AuditTargetKind>;
  /** The affected identity provider. */
  targetProviderId?: Maybe<Scalars['String']['output']>;
  /** The affected user of a user or consent event. Null once the user was deleted. */
  targetUser?: Maybe<UserProfile>;
  /** The live template tree node of a template event. Null once the node was deleted. */
  templateNode?: Maybe<TemplateTree>;
  /** The variant of a variant or content event. Null once the variant was deleted. */
  variant?: Maybe<DocumentVariant>;
  /** The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is. */
  viaClient?: Maybe<OauthClientProfile>;
  /** The OAuth client the actor acted through. Null for first-party sessions and system actions, and for machine clients, which appear as the actor themselves. */
  viaClientId?: Maybe<Scalars['String']['output']>;
};

/** Audit trail for content management and administration operations. Documents and symbols are audited at publish time; templates, asset tree nodes, asset uploads and variant settings are audited on direct edits; user, identity-provider, OAuth-client, OAuth-consent and login-settings changes are audited as `admin` rows. `auditEvents` flattens all of it into one timeline. */
export type AuditLog = {
  /** The action that was performed. */
  action: AuditAction;
  /** The OAuth client the action went through: an app acting for the user, or a machine client acting as itself. Null for first-party sessions, the ops CLI and system actions. */
  clientId?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['Datetime']['output'];
  /** For publish-entity rows: the `Publish` row id. For template rows: the `TemplateTree` row id. For asset tree rows: the `AssetTree` row id; for `ASSET_UPLOADED` and `ASSET_METADATA_UPDATED` rows: the `Asset` id. For variant rows: the `DocumentVariant` id. For admin rows: the audit row id itself, since users, clients and providers have text ids (see `AuditAdminDetail`). */
  entityId: Scalars['UUID']['output'];
  /** The type of entity that was affected. */
  entityType: AuditEntityType;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  rowId: Scalars['UUID']['output'];
  /** The user who performed the action. Null for system actions and for changes made with the ops CLI, which has no session. */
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

/** One entry of the unified audit timeline: `AuditLog` rows plus page, symbol and collection item changes derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`. */
export type AuditOauthClientEvent = AuditEvent & Node & {
  __typename?: 'AuditOauthClientEvent';
  action?: Maybe<AuditEventAction>;
  /** The user who performed the action. Null for system actions. */
  actor?: Maybe<UserProfile>;
  /** Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI. */
  actorUserId?: Maybe<Scalars['String']['output']>;
  /** The asset of an asset event. Null for folders and once the asset was purged. */
  asset?: Maybe<Asset>;
  /** The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted. */
  assetNode?: Maybe<AssetTree>;
  /** The underlying `AuditLog` action. Null for page, symbol and collection item events, which have no audit row of their own. */
  auditAction?: Maybe<AuditAction>;
  /** The `AuditLog` row backing this event; for page, symbol and collection item events the row of the publish that applied them. Null while unpublished and once that row was pruned. */
  auditId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known. */
  name?: Maybe<Scalars['String']['output']>;
  /** When the change took effect. */
  occurredAt?: Maybe<Scalars['Datetime']['output']>;
  /** The live page tree node of a page event. Null once the node was deleted. */
  pageNode?: Maybe<DocumentTree>;
  /** The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned. */
  publishDetail?: Maybe<AuditPublishDetail>;
  /** The applied publish operation behind a page, symbol or collection item event. Null for other events. */
  publishOperation?: Maybe<PublishOperation>;
  /** The `AuditLog` row id, or the `PublishOperation` id for page, symbol and collection item events. */
  rowId: Scalars['UUID']['output'];
  /** Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user's `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet. */
  summary?: Maybe<Scalars['JSON']['output']>;
  /** The live symbol tree node of a symbol event. Null once the node was deleted. */
  symbolNode?: Maybe<SymbolTree>;
  /** The affected OAuth client. */
  targetClientId?: Maybe<Scalars['String']['output']>;
  /** Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings. */
  targetId?: Maybe<Scalars['String']['output']>;
  targetKind?: Maybe<AuditTargetKind>;
  /** The affected user of a user or consent event. Null once the user was deleted. */
  targetUser?: Maybe<UserProfile>;
  /** The affected user; for consent events the consenting user. */
  targetUserId?: Maybe<Scalars['String']['output']>;
  /** The live template tree node of a template event. Null once the node was deleted. */
  templateNode?: Maybe<TemplateTree>;
  /** The variant of a variant or content event. Null once the variant was deleted. */
  variant?: Maybe<DocumentVariant>;
  /** The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is. */
  viaClient?: Maybe<OauthClientProfile>;
  /** The OAuth client the actor acted through. Null for first-party sessions and system actions, and for machine clients, which appear as the actor themselves. */
  viaClientId?: Maybe<Scalars['String']['output']>;
};

/** One entry of the unified audit timeline: `AuditLog` rows plus page, symbol and collection item changes derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`. */
export type AuditPageEvent = AuditEvent & Node & {
  __typename?: 'AuditPageEvent';
  action?: Maybe<AuditEventAction>;
  /** The user who performed the action. Null for system actions. */
  actor?: Maybe<UserProfile>;
  /** Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI. */
  actorUserId?: Maybe<Scalars['String']['output']>;
  /** The asset of an asset event. Null for folders and once the asset was purged. */
  asset?: Maybe<Asset>;
  /** The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted. */
  assetNode?: Maybe<AssetTree>;
  /** The underlying `AuditLog` action. Null for page, symbol and collection item events, which have no audit row of their own. */
  auditAction?: Maybe<AuditAction>;
  /** The `AuditLog` row backing this event; for page, symbol and collection item events the row of the publish that applied them. Null while unpublished and once that row was pruned. */
  auditId?: Maybe<Scalars['UUID']['output']>;
  /** The affected document. Null once nothing is known. */
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** The `DocumentPublishHistory` row written by a content event. Null for tree events and once the row was pruned. */
  historyId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known. */
  name?: Maybe<Scalars['String']['output']>;
  /** The affected tree node. Null for content-only events on documents whose node is gone, and for asset upload and metadata events. */
  nodeId?: Maybe<Scalars['UUID']['output']>;
  /** `folder` or the tree's leaf kind (`document`, `symbol`, `template`, `asset`). */
  nodeType?: Maybe<Scalars['String']['output']>;
  /** When the change took effect. */
  occurredAt?: Maybe<Scalars['Datetime']['output']>;
  /** The live page tree node of a page event. Null once the node was deleted. */
  pageNode?: Maybe<DocumentTree>;
  /** The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned. */
  publishDetail?: Maybe<AuditPublishDetail>;
  /** The publish this event belongs to. */
  publishId?: Maybe<Scalars['UUID']['output']>;
  /** The applied publish operation behind a page, symbol or collection item event. Null for other events. */
  publishOperation?: Maybe<PublishOperation>;
  /** The publish operation behind a page, symbol or collection item event. */
  publishOperationId?: Maybe<Scalars['UUID']['output']>;
  /** The `AuditLog` row id, or the `PublishOperation` id for page, symbol and collection item events. */
  rowId: Scalars['UUID']['output'];
  /** Slug path of the tree node at the time of the event. Null for folders without one and once nothing is known. */
  slugPath?: Maybe<Scalars['String']['output']>;
  /** Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user's `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet. */
  summary?: Maybe<Scalars['JSON']['output']>;
  /** The live symbol tree node of a symbol event. Null once the node was deleted. */
  symbolNode?: Maybe<SymbolTree>;
  /** Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings. */
  targetId?: Maybe<Scalars['String']['output']>;
  targetKind?: Maybe<AuditTargetKind>;
  /** The affected user of a user or consent event. Null once the user was deleted. */
  targetUser?: Maybe<UserProfile>;
  /** The live template tree node of a template event. Null once the node was deleted. */
  templateNode?: Maybe<TemplateTree>;
  /** The variant of a variant or content event. Null once the variant was deleted. */
  variant?: Maybe<DocumentVariant>;
  /** The affected variant: the changed variant for variant events, the published or unpublished variant for content events. Null for tree events. */
  variantId?: Maybe<Scalars['UUID']['output']>;
  /** The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is. */
  viaClient?: Maybe<OauthClientProfile>;
  /** The OAuth client the actor acted through. Null for first-party sessions and system actions, and for machine clients, which appear as the actor themselves. */
  viaClientId?: Maybe<Scalars['String']['output']>;
};

/** One row per applied publish. Summarises which docs were affected, who contributed, and a diff for content publishes. */
export type AuditPublishDetail = AuditLog & Node & {
  __typename?: 'AuditPublishDetail';
  /** The action that was performed. */
  action: AuditAction;
  affectedDocs: Array<Maybe<Scalars['UUID']['output']>>;
  appliedCount: Scalars['Int']['output'];
  /** The OAuth client the action went through: an app acting for the user, or a machine client acting as itself. Null for first-party sessions, the ops CLI and system actions. */
  clientId?: Maybe<Scalars['String']['output']>;
  /** The publish comment at the time it was applied. */
  comment?: Maybe<Scalars['String']['output']>;
  /** Per-variant content + metadata diffs that landed in this publish. */
  contentDiffsList: Array<AuditContentDiff>;
  /** All users who contributed to this publish. */
  contributorProfiles: UserProfileConnection;
  /** All editors who contributed to this publish. */
  contributors: Array<Maybe<Scalars['String']['output']>>;
  createdAt: Scalars['Datetime']['output'];
  /** For publish-entity rows: the `Publish` row id. For template rows: the `TemplateTree` row id. For asset tree rows: the `AssetTree` row id; for `ASSET_UPLOADED` and `ASSET_METADATA_UPDATED` rows: the `Asset` id. For variant rows: the `DocumentVariant` id. For admin rows: the audit row id itself, since users, clients and providers have text ids (see `AuditAdminDetail`). */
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
  /** The user who performed this action. */
  user?: Maybe<UserProfile>;
  /** The user who performed the action. Null for system actions and for changes made with the ops CLI, which has no session. */
  userId?: Maybe<Scalars['String']['output']>;
};


/** One row per applied publish. Summarises which docs were affected, who contributed, and a diff for content publishes. */
export type AuditPublishDetailContributorProfilesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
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

/** One entry of the unified audit timeline: `AuditLog` rows plus page, symbol and collection item changes derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`. */
export type AuditPublishEvent = AuditEvent & Node & {
  __typename?: 'AuditPublishEvent';
  action?: Maybe<AuditEventAction>;
  /** The user who performed the action. Null for system actions. */
  actor?: Maybe<UserProfile>;
  /** Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI. */
  actorUserId?: Maybe<Scalars['String']['output']>;
  /** The asset of an asset event. Null for folders and once the asset was purged. */
  asset?: Maybe<Asset>;
  /** The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted. */
  assetNode?: Maybe<AssetTree>;
  /** The underlying `AuditLog` action. Null for page, symbol and collection item events, which have no audit row of their own. */
  auditAction?: Maybe<AuditAction>;
  /** The `AuditLog` row backing this event; for page, symbol and collection item events the row of the publish that applied them. Null while unpublished and once that row was pruned. */
  auditId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known. */
  name?: Maybe<Scalars['String']['output']>;
  /** When the change took effect. */
  occurredAt?: Maybe<Scalars['Datetime']['output']>;
  /** The live page tree node of a page event. Null once the node was deleted. */
  pageNode?: Maybe<DocumentTree>;
  /** The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned. */
  publishDetail?: Maybe<AuditPublishDetail>;
  /** The publish this event belongs to. */
  publishId?: Maybe<Scalars['UUID']['output']>;
  /** The applied publish operation behind a page, symbol or collection item event. Null for other events. */
  publishOperation?: Maybe<PublishOperation>;
  /** The `AuditLog` row id, or the `PublishOperation` id for page, symbol and collection item events. */
  rowId: Scalars['UUID']['output'];
  /** Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user's `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet. */
  summary?: Maybe<Scalars['JSON']['output']>;
  /** The live symbol tree node of a symbol event. Null once the node was deleted. */
  symbolNode?: Maybe<SymbolTree>;
  /** Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings. */
  targetId?: Maybe<Scalars['String']['output']>;
  targetKind?: Maybe<AuditTargetKind>;
  /** The affected user of a user or consent event. Null once the user was deleted. */
  targetUser?: Maybe<UserProfile>;
  /** The live template tree node of a template event. Null once the node was deleted. */
  templateNode?: Maybe<TemplateTree>;
  /** The variant of a variant or content event. Null once the variant was deleted. */
  variant?: Maybe<DocumentVariant>;
  /** The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is. */
  viaClient?: Maybe<OauthClientProfile>;
  /** The OAuth client the actor acted through. Null for first-party sessions and system actions, and for machine clients, which appear as the actor themselves. */
  viaClientId?: Maybe<Scalars['String']['output']>;
};

/** One entry of the unified audit timeline: `AuditLog` rows plus page, symbol and collection item changes derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`. */
export type AuditSymbolEvent = AuditEvent & Node & {
  __typename?: 'AuditSymbolEvent';
  action?: Maybe<AuditEventAction>;
  /** The user who performed the action. Null for system actions. */
  actor?: Maybe<UserProfile>;
  /** Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI. */
  actorUserId?: Maybe<Scalars['String']['output']>;
  /** The asset of an asset event. Null for folders and once the asset was purged. */
  asset?: Maybe<Asset>;
  /** The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted. */
  assetNode?: Maybe<AssetTree>;
  /** The underlying `AuditLog` action. Null for page, symbol and collection item events, which have no audit row of their own. */
  auditAction?: Maybe<AuditAction>;
  /** The `AuditLog` row backing this event; for page, symbol and collection item events the row of the publish that applied them. Null while unpublished and once that row was pruned. */
  auditId?: Maybe<Scalars['UUID']['output']>;
  /** The affected document. Null once nothing is known. */
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** The `DocumentPublishHistory` row written by a content event. Null for tree events and once the row was pruned. */
  historyId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known. */
  name?: Maybe<Scalars['String']['output']>;
  /** The affected tree node. Null for content-only events on documents whose node is gone, and for asset upload and metadata events. */
  nodeId?: Maybe<Scalars['UUID']['output']>;
  /** `folder` or the tree's leaf kind (`document`, `symbol`, `template`, `asset`). */
  nodeType?: Maybe<Scalars['String']['output']>;
  /** When the change took effect. */
  occurredAt?: Maybe<Scalars['Datetime']['output']>;
  /** The live page tree node of a page event. Null once the node was deleted. */
  pageNode?: Maybe<DocumentTree>;
  /** The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned. */
  publishDetail?: Maybe<AuditPublishDetail>;
  /** The publish this event belongs to. */
  publishId?: Maybe<Scalars['UUID']['output']>;
  /** The applied publish operation behind a page, symbol or collection item event. Null for other events. */
  publishOperation?: Maybe<PublishOperation>;
  /** The publish operation behind a page, symbol or collection item event. */
  publishOperationId?: Maybe<Scalars['UUID']['output']>;
  /** The `AuditLog` row id, or the `PublishOperation` id for page, symbol and collection item events. */
  rowId: Scalars['UUID']['output'];
  /** Slug path of the tree node at the time of the event. Null for folders without one and once nothing is known. */
  slugPath?: Maybe<Scalars['String']['output']>;
  /** Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user's `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet. */
  summary?: Maybe<Scalars['JSON']['output']>;
  /** The live symbol tree node of a symbol event. Null once the node was deleted. */
  symbolNode?: Maybe<SymbolTree>;
  /** Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings. */
  targetId?: Maybe<Scalars['String']['output']>;
  targetKind?: Maybe<AuditTargetKind>;
  /** The affected user of a user or consent event. Null once the user was deleted. */
  targetUser?: Maybe<UserProfile>;
  /** The live template tree node of a template event. Null once the node was deleted. */
  templateNode?: Maybe<TemplateTree>;
  /** The variant of a variant or content event. Null once the variant was deleted. */
  variant?: Maybe<DocumentVariant>;
  /** The affected variant: the changed variant for variant events, the published or unpublished variant for content events. Null for tree events. */
  variantId?: Maybe<Scalars['UUID']['output']>;
  /** The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is. */
  viaClient?: Maybe<OauthClientProfile>;
  /** The OAuth client the actor acted through. Null for first-party sessions and system actions, and for machine clients, which appear as the actor themselves. */
  viaClientId?: Maybe<Scalars['String']['output']>;
};

/**
 * What an audit event happened to. `page`, `symbol` and `collection_item` events
 * are derived from publish operations, the rest from `AuditLog` rows.
 */
export type AuditTargetKind =
  | 'asset'
  | 'auth_settings'
  | 'collection_item'
  | 'identity_provider'
  | 'oauth_client'
  | 'page'
  | 'publish'
  | 'symbol'
  | 'template'
  | 'user'
  | 'variant';

/** Detail data for template direct-edit audit entries. Deletion rows are the source for `restoreDeletedTemplateNode`. */
export type AuditTemplateDetail = AuditLog & Node & {
  __typename?: 'AuditTemplateDetail';
  /** The action that was performed. */
  action: AuditAction;
  /** The OAuth client the action went through: an app acting for the user, or a machine client acting as itself. Null for first-party sessions, the ops CLI and system actions. */
  clientId?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['Datetime']['output'];
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** For publish-entity rows: the `Publish` row id. For template rows: the `TemplateTree` row id. For asset tree rows: the `AssetTree` row id; for `ASSET_UPLOADED` and `ASSET_METADATA_UPDATED` rows: the `Asset` id. For variant rows: the `DocumentVariant` id. For admin rows: the audit row id itself, since users, clients and providers have text ids (see `AuditAdminDetail`). */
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
  /** Sibling order of the node at the time of the action. */
  orderIndex?: Maybe<Scalars['String']['output']>;
  parentId?: Maybe<Scalars['UUID']['output']>;
  rowId: Scalars['UUID']['output'];
  slug?: Maybe<Scalars['String']['output']>;
  slugPath?: Maybe<Scalars['String']['output']>;
  /** The user who performed this action. */
  user?: Maybe<UserProfile>;
  /** The user who performed the action. Null for system actions and for changes made with the ops CLI, which has no session. */
  userId?: Maybe<Scalars['String']['output']>;
};

/**
 * A condition to be used against `AuditTemplateDetail` object types. All fields
 * are tested for equality and combined with a logical ‘and.’
 */
export type AuditTemplateDetailCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `documentId` field. */
  documentId?: InputMaybe<Scalars['UUID']['input']>;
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
  | 'DOCUMENT_ID_ASC'
  | 'DOCUMENT_ID_DESC'
  | 'ENTITY_ID_ASC'
  | 'ENTITY_ID_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'USER_ID_ASC'
  | 'USER_ID_DESC';

/** One entry of the unified audit timeline: `AuditLog` rows plus page, symbol and collection item changes derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`. */
export type AuditTemplateEvent = AuditEvent & Node & {
  __typename?: 'AuditTemplateEvent';
  action?: Maybe<AuditEventAction>;
  /** The user who performed the action. Null for system actions. */
  actor?: Maybe<UserProfile>;
  /** Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI. */
  actorUserId?: Maybe<Scalars['String']['output']>;
  /** The asset of an asset event. Null for folders and once the asset was purged. */
  asset?: Maybe<Asset>;
  /** The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted. */
  assetNode?: Maybe<AssetTree>;
  /** The underlying `AuditLog` action. Null for page, symbol and collection item events, which have no audit row of their own. */
  auditAction?: Maybe<AuditAction>;
  /** The `AuditLog` row backing this event; for page, symbol and collection item events the row of the publish that applied them. Null while unpublished and once that row was pruned. */
  auditId?: Maybe<Scalars['UUID']['output']>;
  /** The affected document. Null once nothing is known. */
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known. */
  name?: Maybe<Scalars['String']['output']>;
  /** The affected tree node. Null for content-only events on documents whose node is gone, and for asset upload and metadata events. */
  nodeId?: Maybe<Scalars['UUID']['output']>;
  /** `folder` or the tree's leaf kind (`document`, `symbol`, `template`, `asset`). */
  nodeType?: Maybe<Scalars['String']['output']>;
  /** When the change took effect. */
  occurredAt?: Maybe<Scalars['Datetime']['output']>;
  /** The live page tree node of a page event. Null once the node was deleted. */
  pageNode?: Maybe<DocumentTree>;
  /** The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned. */
  publishDetail?: Maybe<AuditPublishDetail>;
  /** The applied publish operation behind a page, symbol or collection item event. Null for other events. */
  publishOperation?: Maybe<PublishOperation>;
  /** The `AuditLog` row id, or the `PublishOperation` id for page, symbol and collection item events. */
  rowId: Scalars['UUID']['output'];
  /** Slug path of the tree node at the time of the event. Null for folders without one and once nothing is known. */
  slugPath?: Maybe<Scalars['String']['output']>;
  /** Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user's `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet. */
  summary?: Maybe<Scalars['JSON']['output']>;
  /** The live symbol tree node of a symbol event. Null once the node was deleted. */
  symbolNode?: Maybe<SymbolTree>;
  /** Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings. */
  targetId?: Maybe<Scalars['String']['output']>;
  targetKind?: Maybe<AuditTargetKind>;
  /** The affected user of a user or consent event. Null once the user was deleted. */
  targetUser?: Maybe<UserProfile>;
  /** The live template tree node of a template event. Null once the node was deleted. */
  templateNode?: Maybe<TemplateTree>;
  /** The variant of a variant or content event. Null once the variant was deleted. */
  variant?: Maybe<DocumentVariant>;
  /** The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is. */
  viaClient?: Maybe<OauthClientProfile>;
  /** The OAuth client the actor acted through. Null for first-party sessions and system actions, and for machine clients, which appear as the actor themselves. */
  viaClientId?: Maybe<Scalars['String']['output']>;
};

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

/** One entry of the unified audit timeline: `AuditLog` rows plus page, symbol and collection item changes derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`. */
export type AuditUserEvent = AuditEvent & Node & {
  __typename?: 'AuditUserEvent';
  action?: Maybe<AuditEventAction>;
  /** The user who performed the action. Null for system actions. */
  actor?: Maybe<UserProfile>;
  /** Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI. */
  actorUserId?: Maybe<Scalars['String']['output']>;
  /** The asset of an asset event. Null for folders and once the asset was purged. */
  asset?: Maybe<Asset>;
  /** The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted. */
  assetNode?: Maybe<AssetTree>;
  /** The underlying `AuditLog` action. Null for page, symbol and collection item events, which have no audit row of their own. */
  auditAction?: Maybe<AuditAction>;
  /** The `AuditLog` row backing this event; for page, symbol and collection item events the row of the publish that applied them. Null while unpublished and once that row was pruned. */
  auditId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known. */
  name?: Maybe<Scalars['String']['output']>;
  /** When the change took effect. */
  occurredAt?: Maybe<Scalars['Datetime']['output']>;
  /** The live page tree node of a page event. Null once the node was deleted. */
  pageNode?: Maybe<DocumentTree>;
  /** The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned. */
  publishDetail?: Maybe<AuditPublishDetail>;
  /** The applied publish operation behind a page, symbol or collection item event. Null for other events. */
  publishOperation?: Maybe<PublishOperation>;
  /** The `AuditLog` row id, or the `PublishOperation` id for page, symbol and collection item events. */
  rowId: Scalars['UUID']['output'];
  /** Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user's `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet. */
  summary?: Maybe<Scalars['JSON']['output']>;
  /** The live symbol tree node of a symbol event. Null once the node was deleted. */
  symbolNode?: Maybe<SymbolTree>;
  /** Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings. */
  targetId?: Maybe<Scalars['String']['output']>;
  targetKind?: Maybe<AuditTargetKind>;
  /** The affected user of a user or consent event. Null once the user was deleted. */
  targetUser?: Maybe<UserProfile>;
  /** The affected user; for consent events the consenting user. */
  targetUserId?: Maybe<Scalars['String']['output']>;
  /** The live template tree node of a template event. Null once the node was deleted. */
  templateNode?: Maybe<TemplateTree>;
  /** The variant of a variant or content event. Null once the variant was deleted. */
  variant?: Maybe<DocumentVariant>;
  /** The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is. */
  viaClient?: Maybe<OauthClientProfile>;
  /** The OAuth client the actor acted through. Null for first-party sessions and system actions, and for machine clients, which appear as the actor themselves. */
  viaClientId?: Maybe<Scalars['String']['output']>;
};

/** Detail data for variant settings audit entries: the name, schedule window and order of the variant after the action, plus the previous values for updates. */
export type AuditVariantDetail = AuditLog & Node & {
  __typename?: 'AuditVariantDetail';
  /** The action that was performed. */
  action: AuditAction;
  /** The OAuth client the action went through: an app acting for the user, or a machine client acting as itself. Null for first-party sessions, the ops CLI and system actions. */
  clientId?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['Datetime']['output'];
  displayName: Scalars['String']['output'];
  /** The document the variant belongs to. Kept as a plain id so the row outlives the document. */
  documentId: Scalars['UUID']['output'];
  endAt?: Maybe<Scalars['Datetime']['output']>;
  /** For publish-entity rows: the `Publish` row id. For template rows: the `TemplateTree` row id. For asset tree rows: the `AssetTree` row id; for `ASSET_UPLOADED` and `ASSET_METADATA_UPDATED` rows: the `Asset` id. For variant rows: the `DocumentVariant` id. For admin rows: the audit row id itself, since users, clients and providers have text ids (see `AuditAdminDetail`). */
  entityId: Scalars['UUID']['output'];
  /** The type of entity that was affected. */
  entityType: AuditEntityType;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Previous display name. Null unless the action changed it. */
  oldDisplayName?: Maybe<Scalars['String']['output']>;
  /** Previous window end. Null unless the action changed it. */
  oldEndAt?: Maybe<Scalars['Datetime']['output']>;
  /** Previous sibling order. Null unless the action changed it. */
  oldOrderIndex?: Maybe<Scalars['String']['output']>;
  /** Previous window start. Null unless the action changed it. */
  oldStartAt?: Maybe<Scalars['Datetime']['output']>;
  orderIndex: Scalars['String']['output'];
  rowId: Scalars['UUID']['output'];
  startAt?: Maybe<Scalars['Datetime']['output']>;
  /** The user who performed the action. Null for system actions and for changes made with the ops CLI, which has no session. */
  userId?: Maybe<Scalars['String']['output']>;
  variantId: Scalars['UUID']['output'];
};

/**
 * A condition to be used against `AuditVariantDetail` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type AuditVariantDetailCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `documentId` field. */
  documentId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `entityId` field. */
  entityId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `entityType` field. */
  entityType?: InputMaybe<AuditEntityType>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `userId` field. */
  userId?: InputMaybe<Scalars['String']['input']>;
};

/** A connection to a list of `AuditVariantDetail` values. */
export type AuditVariantDetailConnection = {
  __typename?: 'AuditVariantDetailConnection';
  /** A list of edges which contains the `AuditVariantDetail` and cursor to aid in pagination. */
  edges: Array<Maybe<AuditVariantDetailEdge>>;
  /** A list of `AuditVariantDetail` objects. */
  nodes: Array<Maybe<AuditVariantDetail>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `AuditVariantDetail` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `AuditVariantDetail` edge in the connection. */
export type AuditVariantDetailEdge = {
  __typename?: 'AuditVariantDetailEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `AuditVariantDetail` at the end of the edge. */
  node?: Maybe<AuditVariantDetail>;
};

/** Methods to use when ordering `AuditVariantDetail`. */
export type AuditVariantDetailOrderBy =
  | 'CREATED_AT_ASC'
  | 'CREATED_AT_DESC'
  | 'DOCUMENT_ID_ASC'
  | 'DOCUMENT_ID_DESC'
  | 'ENTITY_ID_ASC'
  | 'ENTITY_ID_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'USER_ID_ASC'
  | 'USER_ID_DESC';

/** One entry of the unified audit timeline: `AuditLog` rows plus page, symbol and collection item changes derived from publish operations, typed by what they happened to. Requires the `audit_read` permission (raises otherwise). Query it through `auditEvents`. */
export type AuditVariantEvent = AuditEvent & Node & {
  __typename?: 'AuditVariantEvent';
  action?: Maybe<AuditEventAction>;
  /** The user who performed the action. Null for system actions. */
  actor?: Maybe<UserProfile>;
  /** Who performed the action; for published and unpublished page, symbol and collection item events the user who submitted the publish. Null for system actions and the ops CLI. */
  actorUserId?: Maybe<Scalars['String']['output']>;
  /** The asset of an asset event. Null for folders and once the asset was purged. */
  asset?: Maybe<Asset>;
  /** The live asset tree node of an asset event. Null for upload and metadata events and once the node was deleted. */
  assetNode?: Maybe<AssetTree>;
  /** The underlying `AuditLog` action. Null for page, symbol and collection item events, which have no audit row of their own. */
  auditAction?: Maybe<AuditAction>;
  /** The `AuditLog` row backing this event; for page, symbol and collection item events the row of the publish that applied them. Null while unpublished and once that row was pruned. */
  auditId?: Maybe<Scalars['UUID']['output']>;
  /** The affected document. Null once nothing is known. */
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the target at the time of the event: the node or variant name, the collection item title, the asset file name, the publish comment, or the user, client or provider name. Null when nothing is known. */
  name?: Maybe<Scalars['String']['output']>;
  /** When the change took effect. */
  occurredAt?: Maybe<Scalars['Datetime']['output']>;
  /** The live page tree node of a page event. Null once the node was deleted. */
  pageNode?: Maybe<DocumentTree>;
  /** The audit detail of the publish this event belongs to, with the content diffs. Null for events outside the publish flow and once the audit row was pruned. */
  publishDetail?: Maybe<AuditPublishDetail>;
  /** The applied publish operation behind a page, symbol or collection item event. Null for other events. */
  publishOperation?: Maybe<PublishOperation>;
  /** The `AuditLog` row id, or the `PublishOperation` id for page, symbol and collection item events. */
  rowId: Scalars['UUID']['output'];
  /** Action-specific extras such as publish counts, previous and new values, the previous variant settings, the role change, the affected user's `email` (kept after the user is gone), the `variantName` of content events (kept after the variant is gone), the `collection` of collection item events, or `draft` for edits not applied yet. */
  summary?: Maybe<Scalars['JSON']['output']>;
  /** The live symbol tree node of a symbol event. Null once the node was deleted. */
  symbolNode?: Maybe<SymbolTree>;
  /** Id of the affected entity, whatever its kind: a tree node, variant, collection item, asset or publish id, or the text id of a user, OAuth client or identity provider. Null for login settings. */
  targetId?: Maybe<Scalars['String']['output']>;
  targetKind?: Maybe<AuditTargetKind>;
  /** The affected user of a user or consent event. Null once the user was deleted. */
  targetUser?: Maybe<UserProfile>;
  /** The live template tree node of a template event. Null once the node was deleted. */
  templateNode?: Maybe<TemplateTree>;
  /** The variant of a variant or content event. Null once the variant was deleted. */
  variant?: Maybe<DocumentVariant>;
  /** The affected variant: the changed variant for variant events, the published or unpublished variant for content events. Null for tree events. */
  variantId?: Maybe<Scalars['UUID']['output']>;
  /** The OAuth client the actor acted through; a deleted client keeps its last name. Null when `viaClientId` is. */
  viaClient?: Maybe<OauthClientProfile>;
  /** The OAuth client the actor acted through. Null for first-party sessions and system actions, and for machine clients, which appear as the actor themselves. */
  viaClientId?: Maybe<Scalars['String']['output']>;
};

/** Site-wide login settings. */
export type AuthSetting = {
  __typename?: 'AuthSetting';
  /** Whether the reader has a second factor themselves, and may therefore switch the requirement on. */
  canRequireSecondFactor?: Maybe<Scalars['Boolean']['output']>;
  /** Whether passkeys can be registered and used to sign in. */
  passkeySignInEnabled?: Maybe<Scalars['Boolean']['output']>;
  /** Empty when password sign-in may be switched off; otherwise the reasons it must stay on. */
  passwordSignInBlockers?: Maybe<Array<Maybe<PasswordSignInBlocker>>>;
  /** Whether email and password sign-in (and password resets) are accepted. Passkeys and identity providers are unaffected. */
  passwordSignInEnabled?: Maybe<Scalars['Boolean']['output']>;
  /** Whether accounts with a password must enrol an authenticator app or passkey before they can use the editor. Accounts that sign in through an identity provider only are exempt. */
  secondFactorRequired?: Maybe<Scalars['Boolean']['output']>;
  updatedAt?: Maybe<Scalars['Datetime']['output']>;
};

export type AvatarUploadConfig = {
  __typename?: 'AvatarUploadConfig';
  acceptedTypes: Array<Scalars['String']['output']>;
  /** Whether this server stores profile pictures; it needs object storage and the image proxy. */
  enabled: Scalars['Boolean']['output'];
  /** Largest accepted upload, in bytes. */
  maxBytes: Scalars['BigInt']['output'];
};

/** All input for the `banUser` mutation. */
export type BanUserInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pExpiresAt?: InputMaybe<Scalars['Datetime']['input']>;
  pReason?: InputMaybe<Scalars['String']['input']>;
  pUserId?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `banUser` mutation. */
export type BanUserPayload = {
  __typename?: 'BanUserPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `ManagedUser`. May be used by Relay 1. */
  managedUserEdge?: Maybe<ManagedUserEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<ManagedUser>;
};


/** The output of our `banUser` mutation. */
export type BanUserPayloadManagedUserEdgeArgs = {
  orderBy?: Array<ManagedUserOrderBy>;
};

/** A collection defined in app code, as last synced through `syncContentIndexSpec`. Retired once the app stops defining it; its items stay. */
export type Collection = Node & {
  __typename?: 'Collection';
  createdAt: Scalars['Datetime']['output'];
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Draft item count up to 10,001; a result above 10,000 means "more than". Needs `content_read`. */
  itemCount?: Maybe<Scalars['Int']['output']>;
  /** The `name` from `defineCollection`; unique. */
  name: Scalars['String']['output'];
  /** Top-level reference field naming an item's parent, which makes the collection a tree. Null for flat collections. */
  parentField?: Maybe<Scalars['String']['output']>;
  /** Whether live items are readable with `content_read_published`. */
  publicRead: Scalars['Boolean']['output'];
  /** Whether items go live through the publish flow. Otherwise the draft is live. */
  publishable: Scalars['Boolean']['output'];
  /** Set while the app no longer defines the collection; its items are read-only. Null for active collections. */
  retiredAt?: Maybe<Scalars['Datetime']['output']>;
  rowId: Scalars['UUID']['output'];
  /** Top-level text field holding an item's slug path segment, e.g. `islands` in `travel/islands`. Null for collections without slug paths. */
  slugField?: Maybe<Scalars['String']['output']>;
  /** Whether items keep a manual order in `orderIndex`. */
  sortable: Scalars['Boolean']['output'];
  /** Top-level item field that names an item. */
  titleField: Scalars['String']['output'];
};

export type CollectionChangedPayload = {
  __typename?: 'CollectionChangedPayload';
  collection?: Maybe<Collection>;
  /** `changed` after writes, `reindex` after the collection was reindexed. */
  event: Scalars['String']['output'];
  id?: Maybe<Scalars['UUID']['output']>;
  /** The changed items; null after a reindex, when more than 100 items changed, or when `collection` is null. */
  itemIds?: Maybe<Array<Scalars['UUID']['output']>>;
};

/**
 * A condition to be used against `Collection` object types. All fields are tested
 * for equality and combined with a logical ‘and.’
 */
export type CollectionCondition = {
  /** Checks for equality with the object’s `name` field. */
  name?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
};

/** A connection to a list of `Collection` values. */
export type CollectionConnection = {
  __typename?: 'CollectionConnection';
  /** A list of edges which contains the `Collection` and cursor to aid in pagination. */
  edges: Array<Maybe<CollectionEdge>>;
  /** A list of `Collection` objects. */
  nodes: Array<Maybe<Collection>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `Collection` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `Collection` edge in the connection. */
export type CollectionEdge = {
  __typename?: 'CollectionEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `Collection` at the end of the edge. */
  node?: Maybe<Collection>;
};

/** One item of a collection, with its draft and live data. Read through `collectionItemsList`. */
export type CollectionItem = Node & {
  __typename?: 'CollectionItem';
  /** Ancestors in the draft tree (needs `content_read`) or with `pPublished` the live one, root first. Empty for roots and outside trees; unreadable items are left out. */
  ancestorsList?: Maybe<Array<Maybe<CollectionItem>>>;
  /** Reads a single `Collection` that is related to this `CollectionItem`. */
  collection?: Maybe<Collection>;
  collectionId: Scalars['UUID']['output'];
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** Set when the draft is deleted. In a publishable collection the item stays live until the deletion is published. */
  deletedAt?: Maybe<Scalars['Datetime']['output']>;
  /** Who deleted the draft. Null while not deleted or once the user is gone. */
  deletedByUser?: Maybe<UserProfile>;
  /** The draft data, with `pFields` only those top-level fields. Needs `content_read`. */
  draftData?: Maybe<Scalars['JSON']['output']>;
  /** The draft's title field. Null when the draft has none. Needs `content_read`. */
  draftTitle?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** The live data: the published data, or the draft without a publish flow; with `pFields` only those top-level fields. Null while nothing is live. */
  liveData?: Maybe<Scalars['JSON']['output']>;
  /** Draft fractional order key in sortable collections, compared byte-wise. Null otherwise. */
  orderIndex?: Maybe<Scalars['String']['output']>;
  publishedAt?: Maybe<Scalars['Datetime']['output']>;
  /** Live order key of a publishable, sortable collection. Null otherwise. */
  publishedOrderIndex?: Maybe<Scalars['String']['output']>;
  /** The items referencing this one, per read (at most 4), returned in read order; live items with `published`. Not selectable below `referencedItemsList`, `ancestorsList`, `collectionItemsBatch` or another `referencedBy`. */
  referencedBy: Array<CollectionReferrersEntry>;
  /** Items the references along `pExpand` point at. `pExpand` lists entries `{ path, fields, expand }`: `path` holds 1 to 8 field names leading to item references through objects, lists and union branches (e.g. `["sections", "author"]`), `fields` the top-level fields to read from the items reached (null for all), `expand` the entries continuing from those items, three levels and 16 entries per level at most. Each item comes once, first level in entry and list order, deeper levels after, with the top-level fields of every entry that reached it, all of them when one entry names none; each level and entry reads at most 500. With `pPublished` live data to live items, otherwise draft to non-deleted items (needs `content_read`). Unreadable items are left out with everything below them. */
  referencedItemsList?: Maybe<Array<Maybe<CollectionItem>>>;
  /** Reads and enables pagination through a set of `ContentRef`. */
  references: ContentRefConnection;
  /** Increases with every saved change; writes pass the revision they started from and fail when it moved on. */
  revision: Scalars['Int']['output'];
  rowId: Scalars['UUID']['output'];
  /** Slugs from the root down to the item joined by `/`, unique per tree; in the draft tree (needs `content_read`) or with `pPublished` the live one. Null without a slug field, like `treePath`, when the item or an ancestor has no valid slug or another item holds the path, and below an item with an offline live parent. */
  slugPath?: Maybe<Scalars['String']['output']>;
  /** Publish state in publishable collections: `draft` until first published, `published` while draft and live data agree, `changed` otherwise (including a pending deletion). Always `draft` without a publish flow. */
  status?: Maybe<DocumentStatus>;
  /** Ids from the root down to the item, in the draft tree (needs `content_read`) or with `pPublished` the live one, where an item with an offline live parent is a root. Null outside trees, for deleted items and while not live. */
  treePath?: Maybe<Array<Maybe<Scalars['UUID']['output']>>>;
  updatedAt: Scalars['Datetime']['output'];
  updatedBy?: Maybe<Scalars['String']['output']>;
  /** Reads and enables pagination through a set of `ContentRef`. */
  usages: ContentRefConnection;
};


/** One item of a collection, with its draft and live data. Read through `collectionItemsList`. */
export type CollectionItemAncestorsListArgs = {
  pPublished?: InputMaybe<Scalars['Boolean']['input']>;
};


/** One item of a collection, with its draft and live data. Read through `collectionItemsList`. */
export type CollectionItemDraftDataArgs = {
  pFields?: InputMaybe<Array<InputMaybe<Scalars['String']['input']>>>;
};


/** One item of a collection, with its draft and live data. Read through `collectionItemsList`. */
export type CollectionItemLiveDataArgs = {
  pFields?: InputMaybe<Array<InputMaybe<Scalars['String']['input']>>>;
};


/** One item of a collection, with its draft and live data. Read through `collectionItemsList`. */
export type CollectionItemReferencedByArgs = {
  published?: InputMaybe<Scalars['Boolean']['input']>;
  reads: Array<CollectionReferrersRead>;
};


/** One item of a collection, with its draft and live data. Read through `collectionItemsList`. */
export type CollectionItemReferencedItemsListArgs = {
  pExpand?: InputMaybe<Scalars['JSON']['input']>;
  pPublished?: InputMaybe<Scalars['Boolean']['input']>;
};


/** One item of a collection, with its draft and live data. Read through `collectionItemsList`. */
export type CollectionItemReferencesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ContentRefCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<ContentRefOrderBy>>;
};


/** One item of a collection, with its draft and live data. Read through `collectionItemsList`. */
export type CollectionItemSlugPathArgs = {
  pPublished?: InputMaybe<Scalars['Boolean']['input']>;
};


/** One item of a collection, with its draft and live data. Read through `collectionItemsList`. */
export type CollectionItemTreePathArgs = {
  pPublished?: InputMaybe<Scalars['Boolean']['input']>;
};


/** One item of a collection, with its draft and live data. Read through `collectionItemsList`. */
export type CollectionItemUsagesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ContentRefCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<ContentRefOrderBy>>;
};

/** A connection to a list of `CollectionItem` values. */
export type CollectionItemConnection = {
  __typename?: 'CollectionItemConnection';
  /** A list of edges which contains the `CollectionItem` and cursor to aid in pagination. */
  edges: Array<Maybe<CollectionItemEdge>>;
  /** A list of `CollectionItem` objects. */
  nodes: Array<Maybe<CollectionItem>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `CollectionItem` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `CollectionItem` edge in the connection. */
export type CollectionItemEdge = {
  __typename?: 'CollectionItemEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `CollectionItem` at the end of the edge. */
  node?: Maybe<CollectionItem>;
};

/** Methods to use when ordering `CollectionItem`. */
export type CollectionItemOrderBy =
  | 'COLLECTION_ID_ASC'
  | 'COLLECTION_ID_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'UPDATED_AT_ASC'
  | 'UPDATED_AT_DESC';

/** The page one query of `collectionItemsBatch` reads. */
export type CollectionItemsBatchEntry = {
  __typename?: 'CollectionItemsBatchEntry';
  items: Array<Maybe<CollectionItem>>;
};

/** One read of `collectionItemsBatch`, with the arguments of `collectionItemsList`. */
export type CollectionItemsRead = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  collection: Scalars['String']['input'];
  desc?: InputMaybe<Scalars['Boolean']['input']>;
  filter?: InputMaybe<Scalars['JSON']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<Scalars['String']['input']>;
};

/** Methods to use when ordering `Collection`. */
export type CollectionOrderBy =
  | 'NAME_ASC'
  | 'NAME_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC';

/** An item one read of `referencedBy` finds, with its live or draft data as the read projects it. */
export type CollectionReferrer = {
  __typename?: 'CollectionReferrer';
  data?: Maybe<Scalars['JSON']['output']>;
  item: CollectionItem;
};

/** The items one read of `referencedBy` finds. */
export type CollectionReferrersEntry = {
  __typename?: 'CollectionReferrersEntry';
  referrers: Array<CollectionReferrer>;
};

/** One read of `referencedBy`: the items of `collection` whose indexed reference field `field` points at the item, or with `within` at it or an item below it in its tree, ordered by `sort` like `collectionItemsList`. */
export type CollectionReferrersRead = {
  collection: Scalars['String']['input'];
  desc?: InputMaybe<Scalars['Boolean']['input']>;
  field: Scalars['String']['input'];
  /** The top-level fields each referring item's `data` holds; all fields when null. */
  fields?: InputMaybe<Array<Scalars['String']['input']>>;
  /** At most 50; defaults to 10. */
  first?: InputMaybe<Scalars['Int']['input']>;
  sort?: InputMaybe<Scalars['String']['input']>;
  within?: InputMaybe<Scalars['Boolean']['input']>;
};

export type CompleteAssetMultipartUploadPayload = {
  __typename?: 'CompleteAssetMultipartUploadPayload';
  asset?: Maybe<Asset>;
};

/** One thing a document variant or a collection item references, typed by what it points at. Maintained by the server from the content; read it through `DocumentVariant.references`, `CollectionItem.references` and the `usages` of assets, documents and items. */
export type ContentRef = {
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** True while the draft holds the reference. */
  inDraft: Scalars['Boolean']['output'];
  /** True while the live content holds the reference. The only rows visible with `content_read_published` alone. */
  inPublished: Scalars['Boolean']['output'];
  /** Reference type discriminator: `symbol`, `asset`, `link` or `item`. */
  kind: ReferenceKind;
  rowId: Scalars['UUID']['output'];
  /** Reads a single `CollectionItem` that is related to this `ContentRef`. */
  sourceItem?: Maybe<CollectionItem>;
  /** The collection item whose data holds the reference. Null when a variant holds it. */
  sourceItemId?: Maybe<Scalars['UUID']['output']>;
  /** Reads a single `DocumentVariant` that is related to this `ContentRef`. */
  variant?: Maybe<DocumentVariant>;
  /** The variant whose content holds the reference. Null when a collection item holds it. */
  variantId?: Maybe<Scalars['UUID']['output']>;
};

/**
 * A condition to be used against `ContentRef` object types. All fields are tested
 * for equality and combined with a logical ‘and.’
 */
export type ContentRefCondition = {
  /** Checks for equality with the object’s `inDraft` field. */
  inDraft?: InputMaybe<Scalars['Boolean']['input']>;
  /** Checks for equality with the object’s `inPublished` field. */
  inPublished?: InputMaybe<Scalars['Boolean']['input']>;
  /** Checks for equality with the object’s `kind` field. */
  kind?: InputMaybe<ReferenceKind>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `sourceItemId` field. */
  sourceItemId?: InputMaybe<Scalars['UUID']['input']>;
  /** Checks for equality with the object’s `variantId` field. */
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};

/** A connection to a list of `ContentRef` values. */
export type ContentRefConnection = {
  __typename?: 'ContentRefConnection';
  /** A list of edges which contains the `ContentRef` and cursor to aid in pagination. */
  edges: Array<Maybe<ContentRefEdge>>;
  /** A list of `ContentRef` objects. */
  nodes: Array<Maybe<ContentRef>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `ContentRef` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `ContentRef` edge in the connection. */
export type ContentRefEdge = {
  __typename?: 'ContentRefEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `ContentRef` at the end of the edge. */
  node?: Maybe<ContentRef>;
};

/** Methods to use when ordering `ContentRef`. */
export type ContentRefOrderBy =
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'SOURCE_ITEM_ID_ASC'
  | 'SOURCE_ITEM_ID_DESC'
  | 'VARIANT_ID_ASC'
  | 'VARIANT_ID_DESC';

export type CreateAssetMultipartUploadPayload = {
  __typename?: 'CreateAssetMultipartUploadPayload';
  asset?: Maybe<Asset>;
  /** The upload key to echo in part and completion calls (the asset id). */
  key: Scalars['String']['output'];
  uploadId: Scalars['String']['output'];
};

export type CreateAssetUploadInput = {
  contentType: Scalars['String']['input'];
  filename: Scalars['String']['input'];
  name?: InputMaybe<Scalars['String']['input']>;
  orderIndex?: InputMaybe<Scalars['String']['input']>;
  /** Parent folder; null places the asset at the tree root. */
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  sizeBytes: Scalars['BigInt']['input'];
  slug: Scalars['String']['input'];
};

export type CreateAssetUploadPayload = {
  __typename?: 'CreateAssetUploadPayload';
  asset?: Maybe<Asset>;
  expiresAt: Scalars['Datetime']['output'];
  headers: Scalars['JSON']['output'];
  method: Scalars['String']['output'];
  url: Scalars['String']['output'];
};

export type CreateAvatarUploadInput = {
  contentType: Scalars['String']['input'];
  sizeBytes: Scalars['BigInt']['input'];
};

export type CreateAvatarUploadPayload = {
  __typename?: 'CreateAvatarUploadPayload';
  headers: Scalars['JSON']['output'];
  method: Scalars['String']['output'];
  url: Scalars['String']['output'];
  userAssetId: Scalars['UUID']['output'];
};

/** All input for the `createCollectionItem` mutation. */
export type CreateCollectionItemInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pCollection?: InputMaybe<Scalars['String']['input']>;
  pData?: InputMaybe<Scalars['JSON']['input']>;
  pOrderIndex?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `createCollectionItem` mutation. */
export type CreateCollectionItemPayload = {
  __typename?: 'CreateCollectionItemPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `CollectionItem`. May be used by Relay 1. */
  collectionItemEdge?: Maybe<CollectionItemEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<CollectionItem>;
};


/** The output of our `createCollectionItem` mutation. */
export type CreateCollectionItemPayloadCollectionItemEdgeArgs = {
  orderBy?: Array<CollectionItemOrderBy>;
};

/** All input for the `createDocumentFromTemplate` mutation. */
export type CreateDocumentFromTemplateInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pRowId?: InputMaybe<Scalars['UUID']['input']>;
  pTemplateId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `createDocumentFromTemplate` mutation. */
export type CreateDocumentFromTemplatePayload = {
  __typename?: 'CreateDocumentFromTemplatePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<CreateFromTemplateResult>;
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

export type CreateFromTemplateResult = {
  __typename?: 'CreateFromTemplateResult';
  documentId?: Maybe<Scalars['UUID']['output']>;
  type?: Maybe<Scalars['String']['output']>;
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
  pOrderIndex?: InputMaybe<Scalars['String']['input']>;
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

/** All input for the `deleteAssetNode` mutation. */
export type DeleteAssetNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `deleteAssetNode` mutation. */
export type DeleteAssetNodePayload = {
  __typename?: 'DeleteAssetNodePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Scalars['UUID']['output']>;
};

/** All input for the `deleteCollectionItem` mutation. */
export type DeleteCollectionItemInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pId?: InputMaybe<Scalars['UUID']['input']>;
  pRevision?: InputMaybe<Scalars['Int']['input']>;
};

/** The output of our `deleteCollectionItem` mutation. */
export type DeleteCollectionItemPayload = {
  __typename?: 'DeleteCollectionItemPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `CollectionItem`. May be used by Relay 1. */
  collectionItemEdge?: Maybe<CollectionItemEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<CollectionItem>;
};


/** The output of our `deleteCollectionItem` mutation. */
export type DeleteCollectionItemPayloadCollectionItemEdgeArgs = {
  orderBy?: Array<CollectionItemOrderBy>;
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

/** All input for the `deleteIdentityProvider` mutation. */
export type DeleteIdentityProviderInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pId?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `deleteIdentityProvider` mutation. */
export type DeleteIdentityProviderPayload = {
  __typename?: 'DeleteIdentityProviderPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Scalars['Boolean']['output']>;
};

/** All input for the `deleteOauthClient` mutation. */
export type DeleteOauthClientInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pClientId?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `deleteOauthClient` mutation. */
export type DeleteOauthClientPayload = {
  __typename?: 'DeleteOauthClientPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Scalars['Boolean']['output']>;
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

/** All input for the `deleteUser` mutation. */
export type DeleteUserInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pUserId?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `deleteUser` mutation. */
export type DeleteUserPayload = {
  __typename?: 'DeleteUserPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Scalars['Boolean']['output']>;
};

/** A page or symbol's identity row; all content lives in `DocumentVariant` rows (every document has at least one). Referenced by `PageNode` and `Symbol` tree nodes. */
export type Document = Node & {
  __typename?: 'Document';
  createdAt: Scalars['Datetime']['output'];
  /** Set when the document is orphaned (no longer referenced by any tree node). The content is retained and restorable. */
  deletedAt?: Maybe<Scalars['Datetime']['output']>;
  /** Reads and enables pagination through a set of `DocumentPublishHistory`. */
  documentPublishHistories: DocumentPublishHistoryConnection;
  /** Reads and enables pagination through a set of `DocumentTree`. */
  documentTrees: DocumentTreeConnection;
  /** Reads and enables pagination through a set of `DocumentVariant`. */
  documentVariants: DocumentVariantConnection;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /**
   * Document IDs of every symbol embedded transitively in this document's
   * resolved content.
   */
  inlinedSymbolIds: Array<Scalars['UUID']['output']>;
  /** Reads a single `DocumentLocation` that is related to this `Document`. */
  location?: Maybe<DocumentLocation>;
  /** Reads and enables pagination through a set of `PublishedTree`. */
  publishedTrees: PublishedTreeConnection;
  /**
   * The fully resolved content of this document as JSON, with all `$symbol-ref`
   * nodes replaced inline recursively. With `variantId`, returns that draft
   * variant; nested symbols resolve to their variant active at `at` (else their
   * baseline). With `publishedSymbols` (draft mode only) nested symbols inline
   * their published content instead, for documents that never publish themselves
   * (templates). Null when unreadable or empty. Only computed when requested.
   */
  resolvedDocument?: Maybe<Scalars['JSON']['output']>;
  rowId: Scalars['UUID']['output'];
  /** Reads and enables pagination through a set of `SymbolTree`. */
  symbolTrees: SymbolTreeConnection;
  /** Reads and enables pagination through a set of `TemplateTree`. */
  templateTrees: TemplateTreeConnection;
  updatedAt: Scalars['Datetime']['output'];
  /** Reads and enables pagination through a set of `ContentRef`. */
  usages: ContentRefConnection;
};


/** A page or symbol's identity row; all content lives in `DocumentVariant` rows (every document has at least one). Referenced by `PageNode` and `Symbol` tree nodes. */
export type DocumentDocumentPublishHistoriesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<DocumentPublishHistoryCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<DocumentPublishHistoryOrderBy>>;
};


/** A page or symbol's identity row; all content lives in `DocumentVariant` rows (every document has at least one). Referenced by `PageNode` and `Symbol` tree nodes. */
export type DocumentDocumentTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<DocumentTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<DocumentTreeOrderBy>>;
};


/** A page or symbol's identity row; all content lives in `DocumentVariant` rows (every document has at least one). Referenced by `PageNode` and `Symbol` tree nodes. */
export type DocumentDocumentVariantsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<DocumentVariantCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<DocumentVariantOrderBy>>;
};


/** A page or symbol's identity row; all content lives in `DocumentVariant` rows (every document has at least one). Referenced by `PageNode` and `Symbol` tree nodes. */
export type DocumentInlinedSymbolIdsArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  publishedSymbols?: InputMaybe<Scalars['Boolean']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** A page or symbol's identity row; all content lives in `DocumentVariant` rows (every document has at least one). Referenced by `PageNode` and `Symbol` tree nodes. */
export type DocumentPublishedTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<PublishedTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<PublishedTreeOrderBy>>;
};


/** A page or symbol's identity row; all content lives in `DocumentVariant` rows (every document has at least one). Referenced by `PageNode` and `Symbol` tree nodes. */
export type DocumentResolvedDocumentArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  publishedSymbols?: InputMaybe<Scalars['Boolean']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** A page or symbol's identity row; all content lives in `DocumentVariant` rows (every document has at least one). Referenced by `PageNode` and `Symbol` tree nodes. */
export type DocumentSymbolTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<SymbolTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<SymbolTreeOrderBy>>;
};


/** A page or symbol's identity row; all content lives in `DocumentVariant` rows (every document has at least one). Referenced by `PageNode` and `Symbol` tree nodes. */
export type DocumentTemplateTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<TemplateTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<TemplateTreeOrderBy>>;
};


/** A page or symbol's identity row; all content lives in `DocumentVariant` rows (every document has at least one). Referenced by `PageNode` and `Symbol` tree nodes. */
export type DocumentUsagesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ContentRefCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<ContentRefOrderBy>>;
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

export type DocumentContentRestoredPayload = {
  __typename?: 'DocumentContentRestoredPayload';
  event: Scalars['String']['output'];
  id?: Maybe<Scalars['UUID']['output']>;
  variant?: Maybe<DocumentVariant>;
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
  /** The user who created this node. */
  createdByUser?: Maybe<UserProfile>;
  /** The active variant for this page right now, falling back to the baseline if nothing is currently published. Null for folder rows. */
  defaultVariant?: Maybe<DocumentVariant>;
  /** Optional icon key from the editor icon registry. Null uses the document type default. */
  icon?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the document. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `document`. Folders are URL-transparent grouping nodes; documents carry a `documentId` and a `slugPath`. */
  nodeType: DocumentTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `DocumentTree` that is related to this `DocumentTree`. */
  parent?: Maybe<DocumentTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Hierarchical path identifier for tree traversal. */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings (e.g. `about-us`, `landing.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). An empty string marks the root document (homepage), only allowed at the root and never with children. */
  slug?: Maybe<Scalars['String']['output']>;
  /** Slug path for URL resolution (e.g. `products/about-us`). URL-form text — `/`-separated. Null for folder nodes. */
  slugPath?: Maybe<Scalars['String']['output']>;
  /** Sort key for stable tree ordering. */
  sortPath: Scalars['String']['output'];
  /** Document type identifier from the workspace document-type registry. Null for folder nodes and when no registry is configured. */
  type?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
  /** The user who last modified this node. */
  updatedByUser?: Maybe<UserProfile>;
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

/** One thing a document variant or a collection item references, typed by what it points at. Maintained by the server from the content; read it through `DocumentVariant.references`, `CollectionItem.references` and the `usages` of assets, documents and items. */
export type DocumentLinkReference = ContentRef & Node & {
  __typename?: 'DocumentLinkReference';
  /** Reads a single `Document` that is related to this `ContentRef`. */
  document?: Maybe<Document>;
  /** The referenced symbol or linked document. Null for other kinds. */
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** True while the draft holds the reference. */
  inDraft: Scalars['Boolean']['output'];
  /** True while the live content holds the reference. The only rows visible with `content_read_published` alone. */
  inPublished: Scalars['Boolean']['output'];
  /** Reference type discriminator: `symbol`, `asset`, `link` or `item`. */
  kind: ReferenceKind;
  rowId: Scalars['UUID']['output'];
  /** Reads a single `CollectionItem` that is related to this `ContentRef`. */
  sourceItem?: Maybe<CollectionItem>;
  /** The collection item whose data holds the reference. Null when a variant holds it. */
  sourceItemId?: Maybe<Scalars['UUID']['output']>;
  /** Reads a single `DocumentVariant` that is related to this `ContentRef`. */
  variant?: Maybe<DocumentVariant>;
  /** The variant whose content holds the reference. Null when a collection item holds it. */
  variantId?: Maybe<Scalars['UUID']['output']>;
};

/** Where a document lives: its tree and the node that holds it, pages before symbols before templates. Null for a document no tree node holds, e.g. one in the trash. */
export type DocumentLocation = {
  __typename?: 'DocumentLocation';
  /** Reads a single `Document` that is related to this `DocumentLocation`. */
  document?: Maybe<Document>;
  documentId: Scalars['UUID']['output'];
  name: Scalars['String']['output'];
  /** Row id of the tree node, as used in editor URLs. */
  nodeRowId: Scalars['UUID']['output'];
  /** Slug path of the node. Null for page nodes without a slug. */
  slugPath?: Maybe<Scalars['String']['output']>;
  /** The tree holding the document: `document` for pages, `symbol` or `template`. */
  tree: TreeKind;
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

/** History of publish operations for documents, with the published content and metadata snapshot per publish. */
export type DocumentPublishHistory = Node & {
  __typename?: 'DocumentPublishHistory';
  action: PublishHistoryAction;
  /** The static content (root tree + props) that was published in this entry. */
  content?: Maybe<Scalars['JSON']['output']>;
  createdAt: Scalars['Datetime']['output'];
  /** The user who made the change this entry published or unpublished. Null once the user was deleted. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The user who made the change this entry published or unpublished. */
  createdByUser?: Maybe<UserProfile>;
  /** Binary snapshot of the document at publish time, used to restore it to this state. Null for unpublish entries. */
  data?: Maybe<Scalars['Base64EncodedBinary']['output']>;
  /** Reads a single `Document` that is related to this `DocumentPublishHistory`. */
  document?: Maybe<Document>;
  documentId: Scalars['UUID']['output'];
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Metadata snapshot (name, type, custom fields) at the moment of publish. */
  metadata?: Maybe<Scalars['JSON']['output']>;
  /** The publish entry of the same variant right before this one, for comparing versions. Null for the first published version. */
  previous?: Maybe<DocumentPublishHistory>;
  /** The publish (if any) that produced this history row. Null for unpublish entries. */
  publishId?: Maybe<Scalars['UUID']['output']>;
  /** The user who submitted the publish that produced this entry. */
  publishedBy: Scalars['String']['output'];
  /** The user who submitted the publish that produced this entry. */
  publishedByUser?: Maybe<UserProfile>;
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
  /** Checks for equality with the object’s `variantId` field. */
  variantId?: InputMaybe<Scalars['UUID']['input']>;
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
  /** Optional icon key from the editor icon registry. Null uses the document type default. */
  icon?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Display name of the document. Empty string when unset; UI falls back to the slug. */
  name: Scalars['String']['output'];
  /** Node type discriminator: `folder` or `document`. Folders are URL-transparent grouping nodes; documents carry a `documentId` and a `slugPath`. */
  nodeType: DocumentTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `DocumentTree` that is related to this `DocumentTree`. */
  parent?: Maybe<DocumentTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Hierarchical path identifier for tree traversal. */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings (e.g. `about-us`, `landing.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). An empty string marks the root document (homepage), only allowed at the root and never with children. */
  slug?: Maybe<Scalars['String']['output']>;
  /** Slug path for URL resolution (e.g. `products/about-us`). URL-form text — `/`-separated. Null for folder nodes. */
  slugPath?: Maybe<Scalars['String']['output']>;
  /** Sort key for stable tree ordering. */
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

/** A scheduled (time-windowed) variant of a document. Every document has at least one variant; the "baseline" is the one with the lowest `orderIndex`. */
export type DocumentVariant = Node & {
  __typename?: 'DocumentVariant';
  /** Live page slug paths this variant's document is published under. Null for non-page documents. */
  affectedSlugPaths?: Maybe<Array<Maybe<Scalars['String']['output']>>>;
  /** Symbol document id this variant belongs to. Null for non-symbol documents. */
  affectedSymbolId?: Maybe<Scalars['UUID']['output']>;
  createdAt: Scalars['Datetime']['output'];
  displayName: Scalars['String']['output'];
  /** Reads a single `Document` that is related to this `DocumentVariant`. */
  document?: Maybe<Document>;
  documentId: Scalars['UUID']['output'];
  endAt?: Maybe<Scalars['Datetime']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Fractional index string for sibling ordering; higher key = higher priority at resolution time. The lowest-`orderIndex` row is the baseline variant. */
  orderIndex: Scalars['String']['output'];
  publishedAt?: Maybe<Scalars['Datetime']['output']>;
  publishedBy?: Maybe<Scalars['String']['output']>;
  /** The user who published this variant. */
  publishedByUser?: Maybe<UserProfile>;
  publishedData?: Maybe<Scalars['JSON']['output']>;
  publishedMetadata?: Maybe<Scalars['JSON']['output']>;
  /** Reads and enables pagination through a set of `ContentRef`. */
  references: ContentRefConnection;
  rowId: Scalars['UUID']['output'];
  startAt?: Maybe<Scalars['Datetime']['output']>;
  status: DocumentStatus;
  updatedAt: Scalars['Datetime']['output'];
};


/** A scheduled (time-windowed) variant of a document. Every document has at least one variant; the "baseline" is the one with the lowest `orderIndex`. */
export type DocumentVariantReferencesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ContentRefCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<ContentRefOrderBy>>;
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
  /** Checks for equality with the object’s `orderIndex` field. */
  orderIndex?: InputMaybe<Scalars['String']['input']>;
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
  | 'ORDER_INDEX_ASC'
  | 'ORDER_INDEX_DESC'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC';

/** All input for the `duplicateSymbolNode` mutation. */
export type DuplicateSymbolNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNodeId: Scalars['UUID']['input'];
  pOrderIndex: Scalars['String']['input'];
};

/** The output of our `duplicateSymbolNode` mutation. */
export type DuplicateSymbolNodePayload = {
  __typename?: 'DuplicateSymbolNodePayload';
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


/** The output of our `duplicateSymbolNode` mutation. */
export type DuplicateSymbolNodePayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>;
};

/** All input for the `duplicateTemplateNode` mutation. */
export type DuplicateTemplateNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNodeId: Scalars['UUID']['input'];
  pOrderIndex: Scalars['String']['input'];
};

/** The output of our `duplicateTemplateNode` mutation. */
export type DuplicateTemplateNodePayload = {
  __typename?: 'DuplicateTemplateNodePayload';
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


/** The output of our `duplicateTemplateNode` mutation. */
export type DuplicateTemplateNodePayloadTemplateTreeEdgeArgs = {
  orderBy?: Array<TemplateTreeOrderBy>;
};

/** All input for the `duplicateTreeNode` mutation. */
export type DuplicateTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNodeId: Scalars['UUID']['input'];
  pOrderIndex: Scalars['String']['input'];
};

/** The output of our `duplicateTreeNode` mutation. */
export type DuplicateTreeNodePayload = {
  __typename?: 'DuplicateTreeNodePayload';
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


/** The output of our `duplicateTreeNode` mutation. */
export type DuplicateTreeNodePayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>;
};

/** A media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata. */
export type FileAsset = Asset & Node & {
  __typename?: 'FileAsset';
  /** Alternative text. Seeded by the classifier when empty; user edits are never overwritten. */
  altText?: Maybe<Scalars['String']['output']>;
  /** Reads and enables pagination through a set of `AssetTree`. */
  assetTrees: AssetTreeConnection;
  /** Caption shown with the asset wherever a placement displays one. Null when the asset has no caption. */
  caption?: Maybe<Scalars['String']['output']>;
  /** Media category discriminating the concrete asset type. Fixed at upload start. */
  category: AssetCategory;
  /** Classifier model. Null when not classified. */
  classificationModel?: Maybe<Scalars['String']['output']>;
  /** Classifier provider (e.g. `anthropic`). Null when not classified. */
  classificationProvider?: Maybe<Scalars['String']['output']>;
  /** Progress of the automatic alt-text/tag classification. */
  classificationStatus: AssetClassificationStatus;
  /** When classification completed. Null when not classified. */
  classifiedAt?: Maybe<Scalars['Datetime']['output']>;
  /** MIME type. Declared at upload start, replaced by the server-detected type during processing. */
  contentType: Scalars['String']['output'];
  /** When the upload was started. */
  createdAt: Scalars['Datetime']['output'];
  /** User who started the upload. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** App-defined metadata as JSON, stored verbatim (max 64 KiB). */
  customMetadata: Scalars['JSON']['output'];
  /** Soft-delete marker set when the last tree node is removed; cleared on re-link. Purged after the retention window. */
  deletedAt?: Maybe<Scalars['Datetime']['output']>;
  downloadUrl?: Maybe<Scalars['String']['output']>;
  /** Machine-readable failure reason. Null unless `failed`. */
  errorReason?: Maybe<AssetErrorReason>;
  /** Storage ETag captured at finalize. Null until verified. */
  etag?: Maybe<Scalars['String']['output']>;
  exif?: Maybe<AssetExif>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Original client filename, for display and downloads only. */
  originalFilename: Scalars['String']['output'];
  previewUrl?: Maybe<Scalars['String']['output']>;
  /** Unique identifier of the asset, used as the upload key. */
  rowId: Scalars['UUID']['output'];
  /** Hex SHA-256 of the content. Null before processing. */
  sha256?: Maybe<Scalars['String']['output']>;
  /** Byte size verified at finalize. Null until verified. */
  sizeBytes?: Maybe<Scalars['BigInt']['output']>;
  /** Lifecycle state of the upload pipeline. */
  state: AssetState;
  /** Search tags. Seeded by the classifier when empty, user-editable. */
  tags: Array<Maybe<Scalars['String']['output']>>;
  thumbnailUrl?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified the asset. */
  updatedBy?: Maybe<Scalars['String']['output']>;
  /** Reads and enables pagination through a set of `ContentRef`. */
  usages: ContentRefConnection;
  /** Whether delivered renditions of this image carry the watermark unless a placement switches it; the public download and the library previews always follow it. Ignored for videos and files. */
  watermark: Scalars['Boolean']['output'];
  /** Where the watermark sits. Null uses the configured default position; a position the server does not allow falls back to it as well. */
  watermarkPosition?: Maybe<AssetAnchor>;
};


/** A media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata. */
export type FileAssetAssetTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<AssetTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<AssetTreeOrderBy>>;
};


/** A media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata. */
export type FileAssetUsagesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ContentRefCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<ContentRefOrderBy>>;
};

export type FinalizeAssetUploadPayload = {
  __typename?: 'FinalizeAssetUploadPayload';
  asset?: Maybe<Asset>;
};

export type FinalizeAvatarUploadPayload = {
  __typename?: 'FinalizeAvatarUploadPayload';
  /** The new profile picture URL. */
  image: Scalars['String']['output'];
};

/** An external OpenID Connect identity provider used for sign-in. The client secret is never readable; `hasClientSecret` tells whether one is stored. Requires the `user_manage` permission (raises otherwise). */
export type IdentityProvider = Node & {
  __typename?: 'IdentityProvider';
  /** Email domains accepted from this provider. Empty means any domain. */
  allowedDomains?: Maybe<Array<Maybe<Scalars['String']['output']>>>;
  /** Redirect URI to register at the provider. */
  callbackUrl: Scalars['String']['output'];
  /** OAuth client id registered at the provider. */
  clientId?: Maybe<Scalars['String']['output']>;
  createdAt?: Maybe<Scalars['Datetime']['output']>;
  /** Admin who created the provider. Null when the ops CLI created it or when that user was deleted. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** OpenID discovery document URL. Null when endpoints were configured by hand. */
  discoveryEndpoint?: Maybe<Scalars['String']['output']>;
  /** Label shown on the sign-in button. */
  displayName?: Maybe<Scalars['String']['output']>;
  /** Disabled providers are hidden from the sign-in screen and reject sign-in attempts. */
  enabled?: Maybe<Scalars['Boolean']['output']>;
  /** Whether a client secret is stored. */
  hasClientSecret?: Maybe<Scalars['Boolean']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** OpenID issuer URL. */
  issuer?: Maybe<Scalars['String']['output']>;
  /** Whether PKCE is used for the authorization code flow. */
  pkce?: Maybe<Scalars['Boolean']['output']>;
  /** Stable slug that is part of the callback URL registered at the provider. */
  providerId?: Maybe<Scalars['String']['output']>;
  /** Claim-to-role mapping applied on every sign-in, as `{"claim": "groups", "map": {"cms-admins": "admin"}, "default": "user"}`. Null when roles are managed manually. */
  roleMapping?: Maybe<Scalars['JSON']['output']>;
  rowId: Scalars['String']['output'];
  /** Scopes requested from the provider. */
  scopes?: Maybe<Array<Maybe<Scalars['String']['output']>>>;
  updatedAt?: Maybe<Scalars['Datetime']['output']>;
};

/**
 * A condition to be used against `IdentityProvider` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type IdentityProviderCondition = {
  /** Checks for equality with the object’s `clientId` field. */
  clientId?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `createdBy` field. */
  createdBy?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `discoveryEndpoint` field. */
  discoveryEndpoint?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `displayName` field. */
  displayName?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `enabled` field. */
  enabled?: InputMaybe<Scalars['Boolean']['input']>;
  /** Checks for equality with the object’s `hasClientSecret` field. */
  hasClientSecret?: InputMaybe<Scalars['Boolean']['input']>;
  /** Checks for equality with the object’s `issuer` field. */
  issuer?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `pkce` field. */
  pkce?: InputMaybe<Scalars['Boolean']['input']>;
  /** Checks for equality with the object’s `providerId` field. */
  providerId?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `updatedAt` field. */
  updatedAt?: InputMaybe<Scalars['Datetime']['input']>;
};

export type IdentityProviderConfigInput = {
  allowedDomains?: InputMaybe<Array<Scalars['String']['input']>>;
  clientId: Scalars['String']['input'];
  /** Omit or pass null on update to keep the stored secret. */
  clientSecret?: InputMaybe<Scalars['String']['input']>;
  discoveryEndpoint?: InputMaybe<Scalars['String']['input']>;
  displayName: Scalars['String']['input'];
  enabled?: InputMaybe<Scalars['Boolean']['input']>;
  issuer: Scalars['String']['input'];
  pkce?: InputMaybe<Scalars['Boolean']['input']>;
  /** Stable slug that becomes part of the callback URL; 2 to 63 lowercase letters, digits and dashes. Ignored on update; "credential" is reserved. */
  providerId: Scalars['String']['input'];
  roleMapping?: InputMaybe<Scalars['JSON']['input']>;
  scopes?: InputMaybe<Array<Scalars['String']['input']>>;
};

/** A connection to a list of `IdentityProvider` values. */
export type IdentityProviderConnection = {
  __typename?: 'IdentityProviderConnection';
  /** A list of edges which contains the `IdentityProvider` and cursor to aid in pagination. */
  edges: Array<Maybe<IdentityProviderEdge>>;
  /** A list of `IdentityProvider` objects. */
  nodes: Array<Maybe<IdentityProvider>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `IdentityProvider` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `IdentityProvider` edge in the connection. */
export type IdentityProviderEdge = {
  __typename?: 'IdentityProviderEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `IdentityProvider` at the end of the edge. */
  node?: Maybe<IdentityProvider>;
};

/** Methods to use when ordering `IdentityProvider`. */
export type IdentityProviderOrderBy =
  | 'CLIENT_ID_ASC'
  | 'CLIENT_ID_DESC'
  | 'CREATED_AT_ASC'
  | 'CREATED_AT_DESC'
  | 'CREATED_BY_ASC'
  | 'CREATED_BY_DESC'
  | 'DISCOVERY_ENDPOINT_ASC'
  | 'DISCOVERY_ENDPOINT_DESC'
  | 'DISPLAY_NAME_ASC'
  | 'DISPLAY_NAME_DESC'
  | 'ENABLED_ASC'
  | 'ENABLED_DESC'
  | 'HAS_CLIENT_SECRET_ASC'
  | 'HAS_CLIENT_SECRET_DESC'
  | 'ISSUER_ASC'
  | 'ISSUER_DESC'
  | 'NATURAL'
  | 'PKCE_ASC'
  | 'PKCE_DESC'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'PROVIDER_ID_ASC'
  | 'PROVIDER_ID_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'UPDATED_AT_ASC'
  | 'UPDATED_AT_DESC';

export type IdentityProviderPayload = {
  __typename?: 'IdentityProviderPayload';
  identityProvider?: Maybe<IdentityProvider>;
};

/** A media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata. */
export type ImageAsset = Asset & Node & {
  __typename?: 'ImageAsset';
  /** Alternative text. Seeded by the classifier when empty; user edits are never overwritten. */
  altText?: Maybe<Scalars['String']['output']>;
  /** Reads and enables pagination through a set of `AssetTree`. */
  assetTrees: AssetTreeConnection;
  /** Caption shown with the asset wherever a placement displays one. Null when the asset has no caption. */
  caption?: Maybe<Scalars['String']['output']>;
  /** Media category discriminating the concrete asset type. Fixed at upload start. */
  category: AssetCategory;
  /** Classifier model. Null when not classified. */
  classificationModel?: Maybe<Scalars['String']['output']>;
  /** Classifier provider (e.g. `anthropic`). Null when not classified. */
  classificationProvider?: Maybe<Scalars['String']['output']>;
  /** Progress of the automatic alt-text/tag classification. */
  classificationStatus: AssetClassificationStatus;
  /** When classification completed. Null when not classified. */
  classifiedAt?: Maybe<Scalars['Datetime']['output']>;
  /** MIME type. Declared at upload start, replaced by the server-detected type during processing. */
  contentType: Scalars['String']['output'];
  /** When the upload was started. */
  createdAt: Scalars['Datetime']['output'];
  /** User who started the upload. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** App-defined metadata as JSON, stored verbatim (max 64 KiB). */
  customMetadata: Scalars['JSON']['output'];
  /** Soft-delete marker set when the last tree node is removed; cleared on re-link. Purged after the retention window. */
  deletedAt?: Maybe<Scalars['Datetime']['output']>;
  downloadUrl?: Maybe<Scalars['String']['output']>;
  /** Machine-readable failure reason. Null unless `failed`. */
  errorReason?: Maybe<AssetErrorReason>;
  /** Storage ETag captured at finalize. Null until verified. */
  etag?: Maybe<Scalars['String']['output']>;
  exif?: Maybe<AssetExif>;
  /** Pixel height. Null before processing. */
  height?: Maybe<Scalars['Int']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Original client filename, for display and downloads only. */
  originalFilename: Scalars['String']['output'];
  previewUrl?: Maybe<Scalars['String']['output']>;
  /** Unique identifier of the asset, used as the upload key. */
  rowId: Scalars['UUID']['output'];
  /** Hex SHA-256 of the content. Null before processing. */
  sha256?: Maybe<Scalars['String']['output']>;
  /** Byte size verified at finalize. Null until verified. */
  sizeBytes?: Maybe<Scalars['BigInt']['output']>;
  /** Lifecycle state of the upload pipeline. */
  state: AssetState;
  /** Search tags. Seeded by the classifier when empty, user-editable. */
  tags: Array<Maybe<Scalars['String']['output']>>;
  /** Base64 ThumbHash preview placeholder. Null before processing. */
  thumbhash?: Maybe<Scalars['String']['output']>;
  thumbnailUrl?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified the asset. */
  updatedBy?: Maybe<Scalars['String']['output']>;
  /** Reads and enables pagination through a set of `ContentRef`. */
  usages: ContentRefConnection;
  /** Whether delivered renditions of this image carry the watermark unless a placement switches it; the public download and the library previews always follow it. Ignored for videos and files. */
  watermark: Scalars['Boolean']['output'];
  /** Where the watermark sits. Null uses the configured default position; a position the server does not allow falls back to it as well. */
  watermarkPosition?: Maybe<AssetAnchor>;
  /** Pixel width. Null before processing. */
  width?: Maybe<Scalars['Int']['output']>;
};


/** A media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata. */
export type ImageAssetAssetTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<AssetTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<AssetTreeOrderBy>>;
};


/** A media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata. */
export type ImageAssetUsagesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ContentRefCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<ContentRefOrderBy>>;
};

export type ImageDeliveryInput = {
  /**
   * Raw imgproxy processing options applied to every rendition (e.g.
   * `rs:fill:0:400/q:80`), validated against the transform modifier
   * schemas server-side. A per-rendition `w:` segment is appended after
   * these, and the output format defaults to `f:webp` when no format
   * option is given. Invalid options fail the request.
   */
  transform?: InputMaybe<Scalars['String']['input']>;
  /**
   * Responsive widths (px). The largest becomes the default `src`; all
   * become `sources` entries. Defaults to a standard responsive set.
   */
  widths?: InputMaybe<Array<Scalars['Int']['input']>>;
};

/** All input for the `importCollectionItems` mutation. */
export type ImportCollectionItemsInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pCollection?: InputMaybe<Scalars['String']['input']>;
  pItems?: InputMaybe<Scalars['JSON']['input']>;
};

/** The output of our `importCollectionItems` mutation. */
export type ImportCollectionItemsPayload = {
  __typename?: 'ImportCollectionItemsPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Scalars['Int']['output']>;
};

export type InvitationInput = {
  email: Scalars['String']['input'];
  /** Display name; defaults to the part of the email before the @. */
  name?: InputMaybe<Scalars['String']['input']>;
  role?: InputMaybe<UserRole>;
};

export type InviteUserPayload = {
  __typename?: 'InviteUserPayload';
  user?: Maybe<ManagedUser>;
};

/** One thing a document variant or a collection item references, typed by what it points at. Maintained by the server from the content; read it through `DocumentVariant.references`, `CollectionItem.references` and the `usages` of assets, documents and items. */
export type ItemReference = ContentRef & Node & {
  __typename?: 'ItemReference';
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** True while the draft holds the reference. */
  inDraft: Scalars['Boolean']['output'];
  /** True while the live content holds the reference. The only rows visible with `content_read_published` alone. */
  inPublished: Scalars['Boolean']['output'];
  /** Reads a single `CollectionItem` that is related to this `ContentRef`. */
  item?: Maybe<CollectionItem>;
  /** The referenced collection item. Null for other kinds. */
  itemId?: Maybe<Scalars['UUID']['output']>;
  /** Reference type discriminator: `symbol`, `asset`, `link` or `item`. */
  kind: ReferenceKind;
  rowId: Scalars['UUID']['output'];
  /** Reads a single `CollectionItem` that is related to this `ContentRef`. */
  sourceItem?: Maybe<CollectionItem>;
  /** The collection item whose data holds the reference. Null when a variant holds it. */
  sourceItemId?: Maybe<Scalars['UUID']['output']>;
  /** Reads a single `DocumentVariant` that is related to this `ContentRef`. */
  variant?: Maybe<DocumentVariant>;
  /** The variant whose content holds the reference. Null when a collection item holds it. */
  variantId?: Maybe<Scalars['UUID']['output']>;
};

/** What the sign-in screen may offer. */
export type LoginOption = {
  __typename?: 'LoginOption';
  passkeySignInEnabled?: Maybe<Scalars['Boolean']['output']>;
  passwordSignInEnabled?: Maybe<Scalars['Boolean']['output']>;
};

/** An OAuth client as seen by an administrator. Secrets are never readable. Requires the `user_manage` permission (raises otherwise). */
export type ManagedOauthClient = Node & {
  __typename?: 'ManagedOauthClient';
  /** Whether the client redirects to a `web` or a `native` target. Null for clients that never redirect. */
  applicationType?: Maybe<Scalars['String']['output']>;
  clientId: Scalars['String']['output'];
  /** When the client was registered. */
  createdAt?: Maybe<Scalars['Datetime']['output']>;
  /** Disabled clients cannot obtain or refresh tokens. */
  disabled?: Maybe<Scalars['Boolean']['output']>;
  grantTypes?: Maybe<Array<Maybe<Scalars['String']['output']>>>;
  /** Whether the client holds a secret that can be rotated. */
  hasSecret?: Maybe<Scalars['Boolean']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** The public JWK Set a `private_key_jwt` client signs its assertions with. Null for every other client and when the set is fetched from `jwks_uri`. */
  jwks?: Maybe<Scalars['JSON']['output']>;
  /** The https URL a `private_key_jwt` client's public JWK Set is fetched from. Null when the set is stored in `jwks`, and for every other client. */
  jwksUri?: Maybe<Scalars['String']['output']>;
  /** How the client obtains tokens. */
  kind?: Maybe<OauthClientKind>;
  /** Display name. Chosen by the client itself for self-registered clients and not verified. */
  name?: Maybe<Scalars['String']['output']>;
  /** Profile of the user who registered the client. Null for provisioned clients. */
  owner?: Maybe<UserProfile>;
  /** User who registered the client. Null for provisioned clients. */
  ownerUserId?: Maybe<Scalars['String']['output']>;
  redirectUris?: Maybe<Array<Maybe<Scalars['String']['output']>>>;
  /** Scopes the client may request; delegated grants are further limited by the consenting user's role. */
  scopes?: Maybe<Array<Maybe<Scalars['String']['output']>>>;
  /** Whether the client is trusted to sign people in without showing the consent screen. */
  skipConsent?: Maybe<Scalars['Boolean']['output']>;
  /** How the client authenticates at the token endpoint; `none` for public clients, `private_key_jwt` for clients that sign assertions. */
  tokenEndpointAuthMethod?: Maybe<Scalars['String']['output']>;
  updatedAt?: Maybe<Scalars['Datetime']['output']>;
  /** Homepage declared by the client. Null when not declared. */
  uri?: Maybe<Scalars['String']['output']>;
};

/**
 * A condition to be used against `ManagedOauthClient` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type ManagedOauthClientCondition = {
  /** Checks for equality with the object’s `applicationType` field. */
  applicationType?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `clientId` field. */
  clientId?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `disabled` field. */
  disabled?: InputMaybe<Scalars['Boolean']['input']>;
  /** Checks for equality with the object’s `hasSecret` field. */
  hasSecret?: InputMaybe<Scalars['Boolean']['input']>;
  /** Checks for equality with the object’s `jwksUri` field. */
  jwksUri?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `kind` field. */
  kind?: InputMaybe<OauthClientKind>;
  /** Checks for equality with the object’s `name` field. */
  name?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `ownerUserId` field. */
  ownerUserId?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `skipConsent` field. */
  skipConsent?: InputMaybe<Scalars['Boolean']['input']>;
  /** Checks for equality with the object’s `tokenEndpointAuthMethod` field. */
  tokenEndpointAuthMethod?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `updatedAt` field. */
  updatedAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `uri` field. */
  uri?: InputMaybe<Scalars['String']['input']>;
};

/** A connection to a list of `ManagedOauthClient` values. */
export type ManagedOauthClientConnection = {
  __typename?: 'ManagedOauthClientConnection';
  /** A list of edges which contains the `ManagedOauthClient` and cursor to aid in pagination. */
  edges: Array<Maybe<ManagedOauthClientEdge>>;
  /** A list of `ManagedOauthClient` objects. */
  nodes: Array<Maybe<ManagedOauthClient>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `ManagedOauthClient` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `ManagedOauthClient` edge in the connection. */
export type ManagedOauthClientEdge = {
  __typename?: 'ManagedOauthClientEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `ManagedOauthClient` at the end of the edge. */
  node?: Maybe<ManagedOauthClient>;
};

/** Methods to use when ordering `ManagedOauthClient`. */
export type ManagedOauthClientOrderBy =
  | 'APPLICATION_TYPE_ASC'
  | 'APPLICATION_TYPE_DESC'
  | 'CLIENT_ID_ASC'
  | 'CLIENT_ID_DESC'
  | 'CREATED_AT_ASC'
  | 'CREATED_AT_DESC'
  | 'DISABLED_ASC'
  | 'DISABLED_DESC'
  | 'HAS_SECRET_ASC'
  | 'HAS_SECRET_DESC'
  | 'JWKS_URI_ASC'
  | 'JWKS_URI_DESC'
  | 'KIND_ASC'
  | 'KIND_DESC'
  | 'NAME_ASC'
  | 'NAME_DESC'
  | 'NATURAL'
  | 'OWNER_USER_ID_ASC'
  | 'OWNER_USER_ID_DESC'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'SKIP_CONSENT_ASC'
  | 'SKIP_CONSENT_DESC'
  | 'TOKEN_ENDPOINT_AUTH_METHOD_ASC'
  | 'TOKEN_ENDPOINT_AUTH_METHOD_DESC'
  | 'UPDATED_AT_ASC'
  | 'UPDATED_AT_DESC'
  | 'URI_ASC'
  | 'URI_DESC';

/** A sign-in session of a managed user. Requires the `user_manage` permission (raises otherwise). */
export type ManagedSession = Node & {
  __typename?: 'ManagedSession';
  createdAt?: Maybe<Scalars['Datetime']['output']>;
  expiresAt?: Maybe<Scalars['Datetime']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Admin who opened this session on the user's behalf. Null for the user's own sessions. */
  impersonatedBy?: Maybe<Scalars['String']['output']>;
  /** Client address recorded at sign-in. Null when unknown. */
  ipAddress?: Maybe<Scalars['String']['output']>;
  rowId: Scalars['String']['output'];
  updatedAt?: Maybe<Scalars['Datetime']['output']>;
  /** Reads a single `ManagedUser` that is related to this `ManagedSession`. */
  user?: Maybe<ManagedUser>;
  /** Browser user agent recorded at sign-in. Null when unknown. */
  userAgent?: Maybe<Scalars['String']['output']>;
  userId?: Maybe<Scalars['String']['output']>;
};

/**
 * A condition to be used against `ManagedSession` object types. All fields are
 * tested for equality and combined with a logical ‘and.’
 */
export type ManagedSessionCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `expiresAt` field. */
  expiresAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `impersonatedBy` field. */
  impersonatedBy?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `ipAddress` field. */
  ipAddress?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `updatedAt` field. */
  updatedAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `userAgent` field. */
  userAgent?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `userId` field. */
  userId?: InputMaybe<Scalars['String']['input']>;
};

/** A connection to a list of `ManagedSession` values. */
export type ManagedSessionConnection = {
  __typename?: 'ManagedSessionConnection';
  /** A list of edges which contains the `ManagedSession` and cursor to aid in pagination. */
  edges: Array<Maybe<ManagedSessionEdge>>;
  /** A list of `ManagedSession` objects. */
  nodes: Array<Maybe<ManagedSession>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `ManagedSession` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `ManagedSession` edge in the connection. */
export type ManagedSessionEdge = {
  __typename?: 'ManagedSessionEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `ManagedSession` at the end of the edge. */
  node?: Maybe<ManagedSession>;
};

/** Methods to use when ordering `ManagedSession`. */
export type ManagedSessionOrderBy =
  | 'CREATED_AT_ASC'
  | 'CREATED_AT_DESC'
  | 'EXPIRES_AT_ASC'
  | 'EXPIRES_AT_DESC'
  | 'IMPERSONATED_BY_ASC'
  | 'IMPERSONATED_BY_DESC'
  | 'IP_ADDRESS_ASC'
  | 'IP_ADDRESS_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'UPDATED_AT_ASC'
  | 'UPDATED_AT_DESC'
  | 'USER_AGENT_ASC'
  | 'USER_AGENT_DESC'
  | 'USER_ID_ASC'
  | 'USER_ID_DESC';

/** A user as seen by an administrator, excluding machine clients. Requires the `user_manage` permission (raises otherwise). */
export type ManagedUser = Node & {
  __typename?: 'ManagedUser';
  /** When a temporary ban ends. Null for permanent bans and unbanned users. */
  banExpires?: Maybe<Scalars['Datetime']['output']>;
  /** Reason recorded with the ban. Null when not banned or none was given. */
  banReason?: Maybe<Scalars['String']['output']>;
  /** True while a ban is in force. */
  banned?: Maybe<Scalars['Boolean']['output']>;
  /** When the user was created or invited. */
  createdAt?: Maybe<Scalars['Datetime']['output']>;
  /** Sign-in email address. */
  email?: Maybe<Scalars['String']['output']>;
  emailVerified?: Maybe<Scalars['Boolean']['output']>;
  /** Whether the user can sign in with a password. */
  hasPassword?: Maybe<Scalars['Boolean']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Profile picture URL. Null without one. */
  image?: Maybe<Scalars['String']['output']>;
  /** When the newest invitation link stops working. Null once the user has signed in or was never invited by link. */
  inviteExpiresAt?: Maybe<Scalars['Datetime']['output']>;
  /** Last session activity. Null when the user never signed in or every session has been purged. */
  lastSeenAt?: Maybe<Scalars['Datetime']['output']>;
  /** Identity providers with an account linked to this user. */
  linkedProviderIds?: Maybe<Array<Maybe<Scalars['String']['output']>>>;
  /** Reads and enables pagination through a set of `ManagedSession`. */
  managedSessionsByUserId: ManagedSessionConnection;
  /** Display name. */
  name?: Maybe<Scalars['String']['output']>;
  /** Application role. Null when the stored role is not one of the known roles. */
  role?: Maybe<UserRole>;
  rowId: Scalars['String']['output'];
  /** Lifecycle status derived from bans, linked accounts, passkeys and open invitation links. */
  status?: Maybe<ManagedUserStatus>;
};


/** A user as seen by an administrator, excluding machine clients. Requires the `user_manage` permission (raises otherwise). */
export type ManagedUserManagedSessionsByUserIdArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ManagedSessionCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<ManagedSessionOrderBy>>;
};

/**
 * A condition to be used against `ManagedUser` object types. All fields are tested
 * for equality and combined with a logical ‘and.’
 */
export type ManagedUserCondition = {
  /** Checks for equality with the object’s `banExpires` field. */
  banExpires?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `banReason` field. */
  banReason?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `banned` field. */
  banned?: InputMaybe<Scalars['Boolean']['input']>;
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `email` field. */
  email?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `emailVerified` field. */
  emailVerified?: InputMaybe<Scalars['Boolean']['input']>;
  /** Checks for equality with the object’s `hasPassword` field. */
  hasPassword?: InputMaybe<Scalars['Boolean']['input']>;
  /** Checks for equality with the object’s `inviteExpiresAt` field. */
  inviteExpiresAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `lastSeenAt` field. */
  lastSeenAt?: InputMaybe<Scalars['Datetime']['input']>;
  /** Checks for equality with the object’s `name` field. */
  name?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `role` field. */
  role?: InputMaybe<UserRole>;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: InputMaybe<Scalars['String']['input']>;
  /** Checks for equality with the object’s `status` field. */
  status?: InputMaybe<ManagedUserStatus>;
};

/** A connection to a list of `ManagedUser` values. */
export type ManagedUserConnection = {
  __typename?: 'ManagedUserConnection';
  /** A list of edges which contains the `ManagedUser` and cursor to aid in pagination. */
  edges: Array<Maybe<ManagedUserEdge>>;
  /** A list of `ManagedUser` objects. */
  nodes: Array<Maybe<ManagedUser>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `ManagedUser` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `ManagedUser` edge in the connection. */
export type ManagedUserEdge = {
  __typename?: 'ManagedUserEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `ManagedUser` at the end of the edge. */
  node?: Maybe<ManagedUser>;
};

/** Methods to use when ordering `ManagedUser`. */
export type ManagedUserOrderBy =
  | 'BANNED_ASC'
  | 'BANNED_DESC'
  | 'BAN_EXPIRES_ASC'
  | 'BAN_EXPIRES_DESC'
  | 'BAN_REASON_ASC'
  | 'BAN_REASON_DESC'
  | 'CREATED_AT_ASC'
  | 'CREATED_AT_DESC'
  | 'EMAIL_ASC'
  | 'EMAIL_DESC'
  | 'EMAIL_VERIFIED_ASC'
  | 'EMAIL_VERIFIED_DESC'
  | 'HAS_PASSWORD_ASC'
  | 'HAS_PASSWORD_DESC'
  | 'INVITE_EXPIRES_AT_ASC'
  | 'INVITE_EXPIRES_AT_DESC'
  | 'LAST_SEEN_AT_ASC'
  | 'LAST_SEEN_AT_DESC'
  | 'NAME_ASC'
  | 'NAME_DESC'
  | 'NATURAL'
  | 'PRIMARY_KEY_ASC'
  | 'PRIMARY_KEY_DESC'
  | 'ROLE_ASC'
  | 'ROLE_DESC'
  | 'ROW_ID_ASC'
  | 'ROW_ID_DESC'
  | 'STATUS_ASC'
  | 'STATUS_DESC';

/** Sort field for the user administration listing. */
export type ManagedUserSort =
  | 'created_at'
  | 'email'
  | 'last_seen_at'
  | 'name'
  | 'role'
  | 'status';

/**
 * Lifecycle of a managed user: `invited` while the invitation link is valid,
 * `invite_expired` once it lapsed before a password, provider or passkey was set
 * up, `banned` while a ban is in force, otherwise `active`.
 */
export type ManagedUserStatus =
  | 'active'
  | 'banned'
  | 'invite_expired'
  | 'invited';

/** All input for the `moveAssetNode` mutation. */
export type MoveAssetNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewOrderIndex?: InputMaybe<Scalars['String']['input']>;
  pNewParentId?: InputMaybe<Scalars['UUID']['input']>;
  pNodeId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `moveAssetNode` mutation. */
export type MoveAssetNodePayload = {
  __typename?: 'MoveAssetNodePayload';
  /** An edge for our `AssetTree`. May be used by Relay 1. */
  assetTreeEdge?: Maybe<AssetTreeEdge>;
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<AssetTree>;
};


/** The output of our `moveAssetNode` mutation. */
export type MoveAssetNodePayloadAssetTreeEdgeArgs = {
  orderBy?: Array<AssetTreeOrderBy>;
};

/** All input for the `moveCollectionItem` mutation. */
export type MoveCollectionItemInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pId?: InputMaybe<Scalars['UUID']['input']>;
  pOrderIndex?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `moveCollectionItem` mutation. */
export type MoveCollectionItemPayload = {
  __typename?: 'MoveCollectionItemPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `CollectionItem`. May be used by Relay 1. */
  collectionItemEdge?: Maybe<CollectionItemEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<CollectionItem>;
};


/** The output of our `moveCollectionItem` mutation. */
export type MoveCollectionItemPayloadCollectionItemEdgeArgs = {
  orderBy?: Array<CollectionItemOrderBy>;
};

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
  /**
   * Cancels an in-flight upload and schedules cleanup of already
   * transferred bytes.
   */
  abortAssetUpload?: Maybe<AbortAssetUploadPayload>;
  /** Creates a new asset tree node (folder or asset) under the given parent. A folder without `pSlug` takes one derived from `pName`. Asset nodes are normally created by the upload mutations. */
  addAssetNode?: Maybe<AddAssetNodePayload>;
  /** Creates a new symbol tree node (folder or symbol) under the given parent. A folder without `pSlug` takes one derived from `pName`. */
  addSymbolNode?: Maybe<AddSymbolNodePayload>;
  /** Creates a new template tree node (folder or template) under the given parent. A folder without `pSlug` takes one derived from `pName`. */
  addTemplateNode?: Maybe<AddTemplateNodePayload>;
  /** Creates a new tree node under the given parent. Pass `null` as parent to create a root-level node. `pNodeType` must be `document` (default) or `folder`. Folders are URL-transparent and do not contribute to descendant `slugPath`s. */
  addTreeNode?: Maybe<AddTreeNodePayload>;
  /** Bans a user, ends their sessions and revokes their delegated tokens. `pExpiresAt` null means until unbanned. Refused for your own account and for the last active admin. Requires the `user_manage` permission. */
  banUser?: Maybe<BanUserPayload>;
  /**
   * Completes the multipart upload in storage; verification happens in
   * `finalizeAssetUpload`.
   */
  completeAssetMultipartUpload?: Maybe<CompleteAssetMultipartUploadPayload>;
  /**
   * Registers a pending asset for a multipart upload. Sign parts with
   * `signAssetPart`, then `completeAssetMultipartUpload` and
   * `finalizeAssetUpload`.
   */
  createAssetMultipartUpload?: Maybe<CreateAssetMultipartUploadPayload>;
  /**
   * Registers a pending asset and presigns a single PUT upload. Confirm
   * with `finalizeAssetUpload`.
   */
  createAssetUpload?: Maybe<CreateAssetUploadPayload>;
  /**
   * Registers a pending profile picture and presigns its single PUT upload.
   * Confirm with `finalizeAvatarUpload`.
   */
  createAvatarUpload?: Maybe<CreateAvatarUploadPayload>;
  /** Adds an item to a collection. A sortable collection places it at `pOrderIndex`, or last when omitted. Needs `content_write`. */
  createCollectionItem?: Maybe<CreateCollectionItemPayload>;
  /** Creates a single `Document`. */
  createDocument?: Maybe<CreateDocumentPayload>;
  /** Creates a document by copying the baseline content of an existing template, returning the new document id and the template's page type. */
  createDocumentFromTemplate?: Maybe<CreateDocumentFromTemplatePayload>;
  /** Creates a new variant of a document, seeded from the baseline variant. Pass `pVariantId` to pre-allocate the ID client-side, and `pOrderIndex` a fractional key computed from the document's existing variants. A key at or below the baseline's makes the new variant the baseline and needs `document_publish`, like any reorder; with `content_write` alone the key must sort above the baseline's. An optional `pStartAt`/`pEndAt` schedule window may be set at creation; the variant stays an unpublished draft either way. */
  createDocumentVariant?: Maybe<CreateDocumentVariantPayload>;
  /** Creates a document and its baseline variant in one call. The baseline variant deliberately shares the document's id, so a collaboration room keyed by that id resolves to it; later variants do not. */
  createDocumentWithContent?: Maybe<CreateDocumentWithContentPayload>;
  /** Registers an OpenID Connect provider; endpoints are read from the issuer's discovery document. Requires the `user_manage` permission. */
  createIdentityProvider?: Maybe<IdentityProviderPayload>;
  /** Creates a machine or app OAuth client. Requires the `user_manage` permission. */
  createOauthClient?: Maybe<OauthClientSecretPayload>;
  /** Creates a document, baseline variant, and symbol tree node atomically. `pOrderIndex` is the fractional sibling key; compute it from the target parent's existing children, since the `a0` default collides with every other symbol created without one. */
  createSymbolWithDocument?: Maybe<CreateSymbolWithDocumentPayload>;
  /** Returns the caller's open draft publish, creating one if none exists. */
  currentDraftPublish?: Maybe<CurrentDraftPublishPayload>;
  /** Deletes an asset tree node. Descendants are removed via cascade; unreferenced assets are soft-deleted. */
  deleteAssetNode?: Maybe<DeleteAssetNodePayload>;
  /** Deletes an item's draft if still at `pRevision`, in trees with its descendants. Publishable items stay live until the deletion is published. Needs `content_write`. */
  deleteCollectionItem?: Maybe<DeleteCollectionItemPayload>;
  /** Deletes a single `Document` using a unique key. */
  deleteDocument?: Maybe<DeleteDocumentPayload>;
  /** Deletes a single `Document` using its globally unique id. */
  deleteDocumentById?: Maybe<DeleteDocumentPayload>;
  /** Deletes a variant; refuses to remove a document's last remaining variant. */
  deleteDocumentVariant?: Maybe<DeleteDocumentVariantPayload>;
  /** Removes a provider and unlinks every account that used it. Refused when password sign-in is off and this was the last provider an admin can use. Requires the `user_manage` permission. */
  deleteIdentityProvider?: Maybe<DeleteIdentityProviderPayload>;
  /** Deletes a client together with its tokens and consents. Requires the `user_manage` permission. */
  deleteOauthClient?: Maybe<DeleteOauthClientPayload>;
  /** Deletes a symbol tree node. All descendant nodes are removed via cascade. */
  deleteSymbolNode?: Maybe<DeleteSymbolNodePayload>;
  /** Deletes a template tree node. All descendant nodes are removed via cascade. */
  deleteTemplateNode?: Maybe<DeleteTemplateNodePayload>;
  /** Deletes a page node. All descendant nodes are removed via cascade. */
  deleteTreeNode?: Maybe<DeleteTreeNodePayload>;
  /** Permanently deletes a user together with their sessions, linked accounts and passkeys; content they created keeps its data but loses the attribution. Refused for your own account and for the last active admin. Requires the `user_manage` permission. */
  deleteUser?: Maybe<DeleteUserPayload>;
  /** Copies a symbol and the draft of its baseline variant to a new sibling at `pOrderIndex`. The copy gets the name suffix `(copy)` and a free slug derived as `<slug>-copy`, `<slug>-copy-2` and so on. Folders cannot be duplicated. */
  duplicateSymbolNode?: Maybe<DuplicateSymbolNodePayload>;
  /** Copies a template and the draft of its baseline variant to a new sibling at `pOrderIndex`. The copy gets the name suffix `(copy)` and a free slug derived as `<slug>-copy`, `<slug>-copy-2` and so on. Folders cannot be duplicated. */
  duplicateTemplateNode?: Maybe<DuplicateTemplateNodePayload>;
  /** Copies a page and the draft of its baseline variant to a new sibling at `pOrderIndex`. The copy gets the name suffix `(copy)` and a free slug derived as `<slug>-copy`, `<slug>-copy-2` and so on. Folders cannot be duplicated. */
  duplicateTreeNode?: Maybe<DuplicateTreeNodePayload>;
  /**
   * Verifies the uploaded bytes and moves the asset to `uploaded`,
   * enqueueing processing. Idempotent.
   */
  finalizeAssetUpload?: Maybe<FinalizeAssetUploadPayload>;
  /**
   * Verifies the uploaded bytes and makes them the signed-in user's profile
   * picture, replacing the previous one.
   */
  finalizeAvatarUpload?: Maybe<FinalizeAvatarUploadPayload>;
  /** Adds up to 10,000 items to a collection in one statement, in the given order. Returns how many were added. Needs `content_write`. */
  importCollectionItems?: Maybe<ImportCollectionItemsPayload>;
  /** Creates a user without a password and emails an invitation. Requires the `user_manage` permission. */
  inviteUser?: Maybe<InviteUserPayload>;
  /** Moves an asset tree node to a new parent. Updates paths for the node and all its descendants. Raises an error if the move would create a cycle. */
  moveAssetNode?: Maybe<MoveAssetNodePayload>;
  /** Moves an item of a sortable collection to the fractional order key `pOrderIndex`, computed by the client between its new neighbours. Last move wins. Needs `content_write`. */
  moveCollectionItem?: Maybe<MoveCollectionItemPayload>;
  /** Moves a symbol tree node to a new parent. Updates paths for the node and all its descendants. Raises an error if the move would create a cycle. */
  moveSymbolNode?: Maybe<MoveSymbolNodePayload>;
  /** Moves a template tree node to a new parent. Updates paths for the node and all its descendants. Raises an error if the move would create a cycle. */
  moveTemplateNode?: Maybe<MoveTemplateNodePayload>;
  /** Moves a page node to a new parent (or to root level if `null`). Updates `path`, `sortPath`, and `slugPath` for the node and all its descendants. Optionally sets a new order index. Raises an error if the move would create a cycle. */
  moveTreeNode?: Maybe<MoveTreeNodePayload>;
  /** Publishes a single document synchronously. With `pVariantId` null, publishes the baseline variant. */
  publishDocument?: Maybe<PublishDocumentPayload>;
  /** Permanently deletes a deleted item that is not live, if still at `pRevision`. References to it then read as missing. Needs `content_write`. */
  purgeCollectionItem?: Maybe<PurgeCollectionItemPayload>;
  /** Queues taking a live item of a publishable collection offline with the draft publish, replacing its pending publish. Returns the queued operation; null when the item is not live. Needs `content_write`. */
  queueCollectionItemUnpublish?: Maybe<QueueCollectionItemUnpublishPayload>;
  /** Adds a `publish_content` op for the document's default variant. Convenience wrapper around `queueVariantPublishContent`. */
  queuePublishContent?: Maybe<QueuePublishContentPayload>;
  /** Adds a publish_content op for the given document variant to the caller's draft publish. */
  queueVariantPublishContent?: Maybe<QueueVariantPublishContentPayload>;
  /** Adds an unpublish op for the given document variant to the caller's draft publish. The variant is unpublished when the draft publish is submitted. Mutually exclusive with publish_content on the same variant. */
  queueVariantUnpublish?: Maybe<QueueVariantUnpublishPayload>;
  /** Deletes the profile picture of the signed-in user. Returns false when there was none. */
  removeAvatar?: Maybe<RemoveAvatarPayload>;
  /** Updates the display name of an asset tree node. Folders also take a slug derived from the new name (kept when the name has no URL-safe characters); assets keep the slug of their uploaded file. */
  renameAssetNodeName?: Maybe<RenameAssetNodeNamePayload>;
  /** Renames the slug of an asset tree node. Updates the `slugPath` for the node and all its descendants. */
  renameAssetNodeSlug?: Maybe<RenameAssetNodeSlugPayload>;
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
  /** Updates the order index of an asset tree node to change its position among siblings. */
  reorderAssetNode?: Maybe<ReorderAssetNodePayload>;
  /** Updates the order index of a symbol tree node to change its position among siblings. */
  reorderSymbolNode?: Maybe<ReorderSymbolNodePayload>;
  /** Updates the order index of a template tree node to change its position among siblings. */
  reorderTemplateNode?: Maybe<ReorderTemplateNodePayload>;
  /** Updates the order index of a page node to change its position among siblings. */
  reorderTreeNode?: Maybe<ReorderTreeNodePayload>;
  /** Replaces the pending invitation link and emails it again. Requires the `user_manage` permission. */
  resendInvite?: Maybe<InviteUserPayload>;
  /** Restores a deleted item's draft if still at `pRevision`, with the descendants deleted along with it. `pData` replaces its data, e.g. when another item took a unique value meanwhile. When its tree parent is gone, pass `pTargetParentId` or `pRestoreToRoot`. Needs `content_write`. */
  restoreCollectionItem?: Maybe<RestoreCollectionItemPayload>;
  /** Restores a deleted asset node or folder and its subtree from the deletion audit log; re-linking clears the assets' soft-delete marker. Assets already purged by the retention worker are skipped. Requires `asset_write`. Same `targetParentId` / `newSlug` / `restoreToRoot` semantics as `restoreDeletedTreeNode`. */
  restoreDeletedAssetNode?: Maybe<RestoreDeletedAssetNodePayload>;
  /** Restores a deleted symbol node or folder and its subtree, relinking the surviving documents. Same `targetParentId` / `newSlug` / `restoreToRoot` semantics as `restoreDeletedTreeNode`. */
  restoreDeletedSymbolNode?: Maybe<RestoreDeletedSymbolNodePayload>;
  /** Restores a deleted template node or folder and its subtree from the deletion audit log, relinking the surviving documents. Same `targetParentId` / `newSlug` / `restoreToRoot` semantics as `restoreDeletedTreeNode`. */
  restoreDeletedTemplateNode?: Maybe<RestoreDeletedTemplateNodePayload>;
  /** Restores a deleted page node or folder and its subtree, re-creating the rows with their original ids; relinking clears the documents' soft-delete marker. Pass `targetParentId` to re-home when the original parent is gone, `newSlug` on a slug collision, `newName` on a folder-name collision, or `restoreToRoot` to re-home at the top level. */
  restoreDeletedTreeNode?: Maybe<RestoreDeletedTreeNodePayload>;
  /** Restores a document variant's content to a previously published version. When the history entry's original variant was deleted, `pVariantId` selects which existing variant to restore into. */
  restoreDocumentContent?: Maybe<RestoreDocumentContentPayload>;
  /**
   * Re-enqueues processing for a `failed` asset whose bytes were already
   * verified.
   */
  retryAssetProcessing?: Maybe<RetryAssetProcessingPayload>;
  /** Reverts an applied document-tree move / rename_slug / update_metadata operation, queuing the inverse operation into the draft. */
  revertPublishOperation?: Maybe<RevertPublishOperationPayload>;
  /** Reverts an applied symbol-tree operation, queuing the inverse operation into the draft. */
  revertSymbolPublishOperation?: Maybe<RevertSymbolPublishOperationPayload>;
  /** Withdraws a pending invitation by deleting the invited user. Refused once the user has signed in. Requires the `user_manage` permission. */
  revokeInvite?: Maybe<RevokeInvitePayload>;
  /** Ends every session of a user and revokes their delegated tokens; returns the number of sessions ended. Requires the `user_manage` permission. */
  revokeUserSessions?: Maybe<RevokeUserSessionsPayload>;
  /** Replaces a client's secret. Requires the `user_manage` permission. */
  rotateClientSecret?: Maybe<OauthClientSecretPayload>;
  /** Enables or disables sign-in through a provider. Disabling is refused when password sign-in is off and this was the last provider an admin can use. Requires the `user_manage` permission. */
  setIdentityProviderEnabled?: Maybe<SetIdentityProviderEnabledPayload>;
  /** Disables or re-enables a client; disabling also revokes its outstanding tokens. Requires the `user_manage` permission. */
  setOauthClientDisabled?: Maybe<SetOauthClientDisabledPayload>;
  /** Changes a user's role. Refused for your own account and when it would demote the last active admin. Requires the `user_manage` permission. */
  setUserRole?: Maybe<SetUserRolePayload>;
  /** Presigns the upload of a single multipart part. */
  signAssetPart?: Maybe<SignAssetPartPayload>;
  /** Submits a draft publish for immediate apply. Selects the pending ops in `pOpIds` (null: all of them) minus `pExcludeOpIds`, so a paged client can submit everything but a few deselected ops. Submitting every pending op transitions the draft; a subset splits the selected ops into a new pending publish and leaves the rest in the draft for a later submit. */
  submitPublish?: Maybe<SubmitPublishPayload>;
  /** Stores the searchable and indexed paths of an app's schemas. Needs the `schema:sync` scope, which only machine clients hold. */
  syncContentIndexSpec?: Maybe<SyncContentIndexSpecPayload>;
  /** Lifts a ban. Requires the `user_manage` permission. */
  unbanUser?: Maybe<UnbanUserPayload>;
  /** Replaces the user-editable metadata of an asset: alt text and caption (null clears them), tags, custom fields, whether it carries the watermark (null means no) and the watermark position (null uses the default position). */
  updateAssetMetadata?: Maybe<UpdateAssetMetadataPayload>;
  /** Saves the login settings. Switching password sign-in off is refused while `passwordSignInBlockers` is not empty; requiring a second factor is refused until the acting admin has one. Requires the `user_manage` permission. */
  updateAuthSettings?: Maybe<UpdateAuthSettingsPayload>;
  /** Replaces an item's draft data if still at `pRevision`; unchanged data is a no-op. In a tree a new parent must be another item of the collection outside the item's subtree, at most 64 levels deep (`BL017`), and the slug path must be free (`BL015`). Needs `content_write`. */
  updateCollectionItem?: Maybe<UpdateCollectionItemPayload>;
  /** Updates a single `Document` using a unique key and a patch. */
  updateDocument?: Maybe<UpdateDocumentPayload>;
  /** Updates a single `Document` using its globally unique id and a patch. */
  updateDocumentById?: Maybe<UpdateDocumentPayload>;
  /** Updates `displayName` / `startAt` / `endAt` / `orderIndex` for a variant. Use `pClearStart` / `pClearEnd` to set null (omitting the field keeps the existing value). `pOrderIndex` null means "leave unchanged". Renaming or rescheduling an unpublished draft needs `content_write`; any order change, or touching a published variant, needs `document_publish`. */
  updateDocumentVariantSettings?: Maybe<UpdateDocumentVariantSettingsPayload>;
  /** Rewrites a provider's configuration. Requires the `user_manage` permission. */
  updateIdentityProvider?: Maybe<IdentityProviderPayload>;
  /** Changes an existing client's name, scopes, redirect URIs or consent handling. Requires the `user_manage` permission. */
  updateOauthClient?: Maybe<OauthClientPayload>;
  /** Updates the name, slug and icon of a symbol tree node in one step. A null `pName` or `pSlug` keeps the current value. A null `pIcon` resets to the default icon. */
  updateSymbolNode?: Maybe<UpdateSymbolNodePayload>;
  /** Updates the name, slug and icon of a template tree node in one step. A null `pName` or `pSlug` keeps the current value. A null `pIcon` resets to the default icon. */
  updateTemplateNode?: Maybe<UpdateTemplateNodePayload>;
  /** Updates the name, slug and icon of a page tree node in one step. A null `pName` or `pSlug` keeps the current value; folders never take a slug. A null `pIcon` resets to the default icon. */
  updateTreeNode?: Maybe<UpdateTreeNodePayload>;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationAbortAssetUploadArgs = {
  assetId: Scalars['UUID']['input'];
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationAddAssetNodeArgs = {
  input: AddAssetNodeInput;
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
export type MutationBanUserArgs = {
  input: BanUserInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCompleteAssetMultipartUploadArgs = {
  assetId: Scalars['UUID']['input'];
  parts: Array<AssetUploadPartInput>;
  uploadId: Scalars['String']['input'];
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateAssetMultipartUploadArgs = {
  input: CreateAssetUploadInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateAssetUploadArgs = {
  input: CreateAssetUploadInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateAvatarUploadArgs = {
  input: CreateAvatarUploadInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateCollectionItemArgs = {
  input: CreateCollectionItemInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateDocumentArgs = {
  input: CreateDocumentInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateDocumentFromTemplateArgs = {
  input: CreateDocumentFromTemplateInput;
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
export type MutationCreateIdentityProviderArgs = {
  input: IdentityProviderConfigInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationCreateOauthClientArgs = {
  input: OauthClientInput;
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
export type MutationDeleteAssetNodeArgs = {
  input: DeleteAssetNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteCollectionItemArgs = {
  input: DeleteCollectionItemInput;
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
export type MutationDeleteIdentityProviderArgs = {
  input: DeleteIdentityProviderInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationDeleteOauthClientArgs = {
  input: DeleteOauthClientInput;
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
export type MutationDeleteUserArgs = {
  input: DeleteUserInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationDuplicateSymbolNodeArgs = {
  input: DuplicateSymbolNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationDuplicateTemplateNodeArgs = {
  input: DuplicateTemplateNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationDuplicateTreeNodeArgs = {
  input: DuplicateTreeNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationFinalizeAssetUploadArgs = {
  assetId: Scalars['UUID']['input'];
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationFinalizeAvatarUploadArgs = {
  userAssetId: Scalars['UUID']['input'];
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationImportCollectionItemsArgs = {
  input: ImportCollectionItemsInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationInviteUserArgs = {
  input: InvitationInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationMoveAssetNodeArgs = {
  input: MoveAssetNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationMoveCollectionItemArgs = {
  input: MoveCollectionItemInput;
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
export type MutationPurgeCollectionItemArgs = {
  input: PurgeCollectionItemInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationQueueCollectionItemUnpublishArgs = {
  input: QueueCollectionItemUnpublishInput;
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
export type MutationRemoveAvatarArgs = {
  input: RemoveAvatarInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRenameAssetNodeNameArgs = {
  input: RenameAssetNodeNameInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRenameAssetNodeSlugArgs = {
  input: RenameAssetNodeSlugInput;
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
export type MutationReorderAssetNodeArgs = {
  input: ReorderAssetNodeInput;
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
export type MutationResendInviteArgs = {
  userId: Scalars['String']['input'];
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRestoreCollectionItemArgs = {
  input: RestoreCollectionItemInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRestoreDeletedAssetNodeArgs = {
  input: RestoreDeletedAssetNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRestoreDeletedSymbolNodeArgs = {
  input: RestoreDeletedSymbolNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRestoreDeletedTemplateNodeArgs = {
  input: RestoreDeletedTemplateNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRestoreDeletedTreeNodeArgs = {
  input: RestoreDeletedTreeNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRestoreDocumentContentArgs = {
  input: RestoreDocumentContentInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRetryAssetProcessingArgs = {
  assetId: Scalars['UUID']['input'];
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRevertPublishOperationArgs = {
  input: RevertPublishOperationInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRevertSymbolPublishOperationArgs = {
  input: RevertSymbolPublishOperationInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRevokeInviteArgs = {
  input: RevokeInviteInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRevokeUserSessionsArgs = {
  input: RevokeUserSessionsInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationRotateClientSecretArgs = {
  clientId: Scalars['String']['input'];
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationSetIdentityProviderEnabledArgs = {
  input: SetIdentityProviderEnabledInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationSetOauthClientDisabledArgs = {
  input: SetOauthClientDisabledInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationSetUserRoleArgs = {
  input: SetUserRoleInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationSignAssetPartArgs = {
  assetId: Scalars['UUID']['input'];
  partNumber: Scalars['Int']['input'];
  uploadId: Scalars['String']['input'];
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationSubmitPublishArgs = {
  input: SubmitPublishInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationSyncContentIndexSpecArgs = {
  input: SyncContentIndexSpecInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationUnbanUserArgs = {
  input: UnbanUserInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateAssetMetadataArgs = {
  input: UpdateAssetMetadataInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateAuthSettingsArgs = {
  input: UpdateAuthSettingsInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateCollectionItemArgs = {
  input: UpdateCollectionItemInput;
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


/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateIdentityProviderArgs = {
  id: Scalars['String']['input'];
  input: IdentityProviderConfigInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateOauthClientArgs = {
  clientId: Scalars['String']['input'];
  input: OauthClientUpdateInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateSymbolNodeArgs = {
  input: UpdateSymbolNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateTemplateNodeArgs = {
  input: UpdateTemplateNodeInput;
};


/** The root mutation type which contains root level fields which mutate data. */
export type MutationUpdateTreeNodeArgs = {
  input: UpdateTreeNodeInput;
};

/** An object with a globally unique `ID`. */
export type Node = {
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
};

/**
 * A `machine` client holds `client_credentials` and needs no redirect URI;
 * an `app` client signs users in through the authorization-code flow and
 * needs at least one. `self_registered` cannot be created here.
 */
export type OauthClientInput = {
  /** App clients only. `web` requires https; `native` allows loopback and private-use schemes. */
  applicationType?: InputMaybe<Scalars['String']['input']>;
  clientId?: InputMaybe<Scalars['String']['input']>;
  /** App clients only. A confidential client gets a secret; a public one authenticates with PKCE alone. */
  confidential?: InputMaybe<Scalars['Boolean']['input']>;
  /** Machine clients only. Public JWK Set (or single JWK) for `private_key_jwt` assertions; the client then gets no secret. */
  jwks?: InputMaybe<Scalars['JSON']['input']>;
  /** Machine clients only. An https URL on a trusted origin serving the JWK Set. Excludes `jwks`. */
  jwksUri?: InputMaybe<Scalars['String']['input']>;
  kind: OauthClientKind;
  name?: InputMaybe<Scalars['String']['input']>;
  /** App clients only. Matched exactly at sign-in, apart from the port of a loopback URI. */
  redirectUris?: InputMaybe<Array<Scalars['String']['input']>>;
  scopes?: InputMaybe<Array<Scalars['String']['input']>>;
  /** App clients only. Skips the consent screen; for first-party apps. */
  skipConsent?: InputMaybe<Scalars['Boolean']['input']>;
};

/**
 * `machine` clients authenticate with their own credentials (client_credentials),
 * `app` clients act on behalf of a consenting user, `self_registered` clients
 * registered themselves dynamically (for example MCP connectors).
 */
export type OauthClientKind =
  | 'app'
  | 'machine'
  | 'self_registered';

export type OauthClientPayload = {
  __typename?: 'OauthClientPayload';
  client?: Maybe<ManagedOauthClient>;
};

/** Public profile of an OAuth client, including deleted clients the audit log still refers to. `name` is chosen by the client at registration and is not verified. */
export type OauthClientProfile = {
  __typename?: 'OauthClientProfile';
  clientId?: Maybe<Scalars['String']['output']>;
  name?: Maybe<Scalars['String']['output']>;
};

/** The secret is returned exactly once and never stored in clear; it is null for a public or `private_key_jwt` client. */
export type OauthClientSecretPayload = {
  __typename?: 'OauthClientSecretPayload';
  client?: Maybe<ManagedOauthClient>;
  clientSecret?: Maybe<Scalars['String']['output']>;
};

/** Fields of an existing client an admin may change. The secret is untouched. */
export type OauthClientUpdateInput = {
  /** Replaces the public keys of a `private_key_jwt` client; include the old key while clients switch over. */
  jwks?: InputMaybe<Scalars['JSON']['input']>;
  /** Replaces the key source of a `private_key_jwt` client with a URL serving its JWK Set. Excludes `jwks`. */
  jwksUri?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  redirectUris?: InputMaybe<Array<Scalars['String']['input']>>;
  scopes?: InputMaybe<Array<Scalars['String']['input']>>;
  skipConsent?: InputMaybe<Scalars['Boolean']['input']>;
};

export type OrphanedDocument = {
  __typename?: 'OrphanedDocument';
  baselineVariantId?: Maybe<Scalars['UUID']['output']>;
  deletedAt?: Maybe<Scalars['Datetime']['output']>;
  deletedBy?: Maybe<Scalars['String']['output']>;
  /** The user who deleted this document. */
  deletedByUser?: Maybe<UserProfile>;
  /** The soft-deleted document. Null for folders and assets. */
  documentId?: Maybe<Scalars['UUID']['output']>;
  lastKnownName?: Maybe<Scalars['String']['output']>;
  /** Null for page folders, which never carry a slug. */
  lastKnownSlugPath?: Maybe<Scalars['String']['output']>;
  nodeId?: Maybe<Scalars['UUID']['output']>;
  /** `folder`, or the tree's leaf kind (`document`, `symbol`, `template`, `asset`). Restoring a folder re-creates its whole deleted subtree. */
  nodeType?: Maybe<Scalars['String']['output']>;
  parentNodeId?: Maybe<Scalars['UUID']['output']>;
  sourceKind?: Maybe<Scalars['String']['output']>;
  sourceOpId?: Maybe<Scalars['UUID']['output']>;
  tree?: Maybe<TreeKind>;
  wasPublished?: Maybe<Scalars['Boolean']['output']>;
};

/** A connection to a list of `OrphanedDocument` values. */
export type OrphanedDocumentConnection = {
  __typename?: 'OrphanedDocumentConnection';
  /** A list of edges which contains the `OrphanedDocument` and cursor to aid in pagination. */
  edges: Array<Maybe<OrphanedDocumentEdge>>;
  /** A list of `OrphanedDocument` objects. */
  nodes: Array<Maybe<OrphanedDocument>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `OrphanedDocument` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `OrphanedDocument` edge in the connection. */
export type OrphanedDocumentEdge = {
  __typename?: 'OrphanedDocumentEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `OrphanedDocument` at the end of the edge. */
  node?: Maybe<OrphanedDocument>;
};

/** An input for mutations affecting `OrphanedDocument` */
export type OrphanedDocumentInput = {
  baselineVariantId?: InputMaybe<Scalars['UUID']['input']>;
  deletedAt?: InputMaybe<Scalars['Datetime']['input']>;
  deletedBy?: InputMaybe<Scalars['String']['input']>;
  /** The soft-deleted document. Null for folders and assets. */
  documentId?: InputMaybe<Scalars['UUID']['input']>;
  lastKnownName?: InputMaybe<Scalars['String']['input']>;
  /** Null for page folders, which never carry a slug. */
  lastKnownSlugPath?: InputMaybe<Scalars['String']['input']>;
  nodeId?: InputMaybe<Scalars['UUID']['input']>;
  /** `folder`, or the tree's leaf kind (`document`, `symbol`, `template`, `asset`). Restoring a folder re-creates its whole deleted subtree. */
  nodeType?: InputMaybe<Scalars['String']['input']>;
  parentNodeId?: InputMaybe<Scalars['UUID']['input']>;
  sourceKind?: InputMaybe<Scalars['String']['input']>;
  sourceOpId?: InputMaybe<Scalars['UUID']['input']>;
  tree?: InputMaybe<TreeKind>;
  wasPublished?: InputMaybe<Scalars['Boolean']['input']>;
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
  /** The user who created this node. */
  createdByUser?: Maybe<UserProfile>;
  /** The active variant for this page right now, falling back to the baseline if nothing is currently published. Null for folder rows. */
  defaultVariant?: Maybe<DocumentVariant>;
  /** Reads a single `Document` that is related to this `DocumentTree`. */
  document?: Maybe<Document>;
  /** Reference to the associated document. Required for document nodes, null for folders. */
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** Optional icon key from the editor icon registry. Null uses the document type default. */
  icon?: Maybe<Scalars['String']['output']>;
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
  /** Node type discriminator: `folder` or `document`. Folders are URL-transparent grouping nodes; documents carry a `documentId` and a `slugPath`. */
  nodeType: DocumentTreeNodeType;
  /** Fractional index string for sibling ordering, computed client-side. */
  orderIndex: Scalars['String']['output'];
  /** Reads a single `DocumentTree` that is related to this `DocumentTree`. */
  parent?: Maybe<DocumentTree>;
  /** Reference to the parent node. Null for root-level nodes. */
  parentId?: Maybe<Scalars['UUID']['output']>;
  /** Hierarchical path identifier for tree traversal. */
  path: Scalars['LTree']['output'];
  /**
   * The fully resolved document content as JSON. All `$symbol-ref` nodes are
   * replaced inline with the referenced symbol's content, recursively. `at`
   * selects the variant window: in published mode for the page and all nested
   * symbols, in draft mode (`variantId` given) for nested symbols only.
   * `publishedSymbols` applies in draft mode only and inlines published
   * symbol content instead. Only computed when requested.
   */
  resolvedDocument?: Maybe<Scalars['JSON']['output']>;
  /** Unique identifier for the tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings (e.g. `about-us`, `landing.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). An empty string marks the root document (homepage), only allowed at the root and never with children. */
  slug?: Maybe<Scalars['String']['output']>;
  /** Slug path for URL resolution (e.g. `products/about-us`). URL-form text — `/`-separated. Null for folder nodes. */
  slugPath?: Maybe<Scalars['String']['output']>;
  /** Sort key for stable tree ordering. */
  sortPath: Scalars['String']['output'];
  /** Document type identifier from the workspace document-type registry. Null for folder nodes and when no registry is configured. */
  type?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
  /** The user who last modified this node. */
  updatedByUser?: Maybe<UserProfile>;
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
  publishedSymbols?: InputMaybe<Scalars['Boolean']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** A hierarchical page tree for organizing the site structure. */
export type PageNodeResolvedDocumentArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  publishedSymbols?: InputMaybe<Scalars['Boolean']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};

/**
 * Why password sign-in cannot be switched off right now: no identity provider is
 * enabled, or no active admin has an account linked to an enabled provider.
 */
export type PasswordSignInBlocker =
  | 'no_admin_with_external_account'
  | 'no_enabled_provider';

/** Catalogue of application permissions. Each value names a resource and the action it allows, as `resource_action`. */
export type Permission =
  | 'asset_read'
  | 'asset_write'
  | 'audit_read'
  | 'content_read'
  | 'content_read_published'
  | 'content_write'
  | 'document_publish'
  | 'publish_read'
  | 'schema_sync'
  | 'user_manage';

/** An enabled identity provider as offered on the sign-in screen. */
export type PublicIdentityProvider = {
  __typename?: 'PublicIdentityProvider';
  displayName?: Maybe<Scalars['String']['output']>;
  providerId?: Maybe<Scalars['String']['output']>;
};

/** A connection to a list of `PublicIdentityProvider` values. */
export type PublicIdentityProviderConnection = {
  __typename?: 'PublicIdentityProviderConnection';
  /** A list of edges which contains the `PublicIdentityProvider` and cursor to aid in pagination. */
  edges: Array<Maybe<PublicIdentityProviderEdge>>;
  /** A list of `PublicIdentityProvider` objects. */
  nodes: Array<Maybe<PublicIdentityProvider>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `PublicIdentityProvider` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `PublicIdentityProvider` edge in the connection. */
export type PublicIdentityProviderEdge = {
  __typename?: 'PublicIdentityProviderEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `PublicIdentityProvider` at the end of the edge. */
  node?: Maybe<PublicIdentityProvider>;
};

/** The unit of editor intent that groups operations to apply atomically, like a git commit. */
export type Publish = Node & {
  __typename?: 'Publish';
  /** Pages, subtrees, variants, symbols, collections and collection items the applied operations of this publish touched, for cache invalidation. */
  affectedTargets?: Maybe<PublishAffectedTarget>;
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  /** Optional human description ("Q3 release", "Fix typo on /about"). */
  comment?: Maybe<Scalars['String']['output']>;
  /** All users who contributed to this publish. */
  contributorProfiles: UserProfileConnection;
  contributors: Array<Maybe<Scalars['String']['output']>>;
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The user who created this publish. */
  createdByUser?: Maybe<UserProfile>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Reads and enables pagination through a set of `PublishOperation`. */
  publishOperations: PublishOperationConnection;
  rowId: Scalars['UUID']['output'];
  /** Lifecycle: draft → pending → applying → applied | failed. */
  status: PublishStatus;
  submittedAt?: Maybe<Scalars['Datetime']['output']>;
  submittedBy?: Maybe<Scalars['String']['output']>;
  /** The user who submitted this publish. */
  submittedByUser?: Maybe<UserProfile>;
  updatedAt: Scalars['Datetime']['output'];
};


/** The unit of editor intent that groups operations to apply atomically, like a git commit. */
export type PublishContributorProfilesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


/** The unit of editor intent that groups operations to apply atomically, like a git commit. */
export type PublishPublishOperationsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<PublishOperationCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<PublishOperationOrderBy>>;
};

/** Cache targets of the applied operations of a publish. Each list is distinct and null when empty. */
export type PublishAffectedTarget = {
  __typename?: 'PublishAffectedTarget';
  /** Collections with more changed items than that; any of their items may have changed. */
  bulkCollectionNames?: Maybe<Array<Maybe<Scalars['String']['output']>>>;
  /** Collection items whose live state or live tree position the publish changed, of collections with at most 1,000 such items. */
  collectionItemIds?: Maybe<Array<Maybe<Scalars['UUID']['output']>>>;
  /** Collections whose items were published, unpublished or deleted. */
  collectionNames?: Maybe<Array<Maybe<Scalars['String']['output']>>>;
  /** Page slug paths whose content or URL changed, including the old path of moved, renamed or deleted pages. */
  slugPaths?: Maybe<Array<Maybe<Scalars['String']['output']>>>;
  /** Old and new slug paths of pages whose URL changed or that got deleted; every page below them changed too. */
  subtreeSlugPaths?: Maybe<Array<Maybe<Scalars['String']['output']>>>;
  /** Symbol documents touched by content or symbol-tree operations. */
  symbolIds?: Maybe<Array<Maybe<Scalars['UUID']['output']>>>;
  /** Current symbol-tree slug paths of the touched symbols. */
  symbolSlugPaths?: Maybe<Array<Maybe<Scalars['String']['output']>>>;
  /** Variants whose content was published or unpublished. */
  variantIds?: Maybe<Array<Maybe<Scalars['UUID']['output']>>>;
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

/** One operation within a publish. */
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
  /** For tree ops: the `DocumentTree` or `SymbolTree` row id. For `publish_content`: the `DocumentVariant` row id. For `collection` ops: the `CollectionItem` id. */
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
  updatedAt: Scalars['Datetime']['output'];
};

/** One operation within a publish. */
export type PublishOperationAdd = Node & PublishOperation & {
  __typename?: 'PublishOperationAdd';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The user who created this operation. */
  createdByUser?: Maybe<UserProfile>;
  /** Root of the deleted subtree, carrying its displayed name, slug, and slug path. */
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
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  slug?: Maybe<Scalars['String']['output']>;
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: the `DocumentTree` or `SymbolTree` row id. For `publish_content`: the `DocumentVariant` row id. For `collection` ops: the `CollectionItem` id. */
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
  type?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
  variant?: Maybe<DocumentVariant>;
};

export type PublishOperationChangedPayload = {
  __typename?: 'PublishOperationChangedPayload';
  /** The collection whose item the changed operation targets; null for operations on other trees. */
  affectedCollection?: Maybe<Scalars['String']['output']>;
  affectsVariantOps: Scalars['Boolean']['output'];
  event: Scalars['String']['output'];
  id?: Maybe<Scalars['UUID']['output']>;
  publish?: Maybe<Publish>;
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

/** One operation within a publish. */
export type PublishOperationDelete = Node & PublishOperation & {
  __typename?: 'PublishOperationDelete';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  /** The collection of a collection item operation. Null for document and symbol operations. */
  collectionName?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The user who created this operation. */
  createdByUser?: Maybe<UserProfile>;
  /** Root of the deleted subtree, carrying its displayed name, slug, and slug path. */
  deletedNode?: Maybe<PublishedTree>;
  documentSource?: Maybe<DocumentTree>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** The item title when the operation was queued. Null for document and symbol operations. */
  itemTitle?: Maybe<Scalars['String']['output']>;
  operation: PublishOpKind;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: the `DocumentTree` or `SymbolTree` row id. For `publish_content`: the `DocumentVariant` row id. For `collection` ops: the `CollectionItem` id. */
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

/** One operation within a publish. */
export type PublishOperationMove = Node & PublishOperation & {
  __typename?: 'PublishOperationMove';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The user who created this operation. */
  createdByUser?: Maybe<UserProfile>;
  /** Root of the deleted subtree, carrying its displayed name, slug, and slug path. */
  deletedNode?: Maybe<PublishedTree>;
  documentSource?: Maybe<DocumentTree>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  newOrderIndex: Scalars['String']['output'];
  newParentId?: Maybe<Scalars['UUID']['output']>;
  operation: PublishOpKind;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: the `DocumentTree` or `SymbolTree` row id. For `publish_content`: the `DocumentVariant` row id. For `collection` ops: the `CollectionItem` id. */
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

/** One operation within a publish. */
export type PublishOperationPublishContent = Node & PublishOperation & {
  __typename?: 'PublishOperationPublishContent';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  /** The collection of a collection item operation. Null for document and symbol operations. */
  collectionName?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The user who created this operation. */
  createdByUser?: Maybe<UserProfile>;
  /** Root of the deleted subtree, carrying its displayed name, slug, and slug path. */
  deletedNode?: Maybe<PublishedTree>;
  documentSource?: Maybe<DocumentTree>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** The item title when the operation was queued. Null for document and symbol operations. */
  itemTitle?: Maybe<Scalars['String']['output']>;
  operation: PublishOpKind;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: the `DocumentTree` or `SymbolTree` row id. For `publish_content`: the `DocumentVariant` row id. For `collection` ops: the `CollectionItem` id. */
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
  updatedAt: Scalars['Datetime']['output'];
  variant?: Maybe<DocumentVariant>;
};

/** One operation within a publish. */
export type PublishOperationRenameSlug = Node & PublishOperation & {
  __typename?: 'PublishOperationRenameSlug';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The user who created this operation. */
  createdByUser?: Maybe<UserProfile>;
  /** Root of the deleted subtree, carrying its displayed name, slug, and slug path. */
  deletedNode?: Maybe<PublishedTree>;
  documentSource?: Maybe<DocumentTree>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  newSlug: Scalars['String']['output'];
  operation: PublishOpKind;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: the `DocumentTree` or `SymbolTree` row id. For `publish_content`: the `DocumentVariant` row id. For `collection` ops: the `CollectionItem` id. */
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
  updatedAt: Scalars['Datetime']['output'];
  variant?: Maybe<DocumentVariant>;
};

/** One operation within a publish. */
export type PublishOperationUnpublish = Node & PublishOperation & {
  __typename?: 'PublishOperationUnpublish';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  /** The collection of a collection item operation. Null for document and symbol operations. */
  collectionName?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The user who created this operation. */
  createdByUser?: Maybe<UserProfile>;
  /** Root of the deleted subtree, carrying its displayed name, slug, and slug path. */
  deletedNode?: Maybe<PublishedTree>;
  documentSource?: Maybe<DocumentTree>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** The item title when the operation was queued. Null for document and symbol operations. */
  itemTitle?: Maybe<Scalars['String']['output']>;
  operation: PublishOpKind;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: the `DocumentTree` or `SymbolTree` row id. For `publish_content`: the `DocumentVariant` row id. For `collection` ops: the `CollectionItem` id. */
  targetId: Scalars['UUID']['output'];
  tree: PublishTreeKind;
  updatedAt: Scalars['Datetime']['output'];
  variant?: Maybe<DocumentVariant>;
};

/** One operation within a publish. */
export type PublishOperationUpdateMetadata = Node & PublishOperation & {
  __typename?: 'PublishOperationUpdateMetadata';
  appliedAt?: Maybe<Scalars['Datetime']['output']>;
  attemptCount: Scalars['Int']['output'];
  createdAt: Scalars['Datetime']['output'];
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The user who created this operation. */
  createdByUser?: Maybe<UserProfile>;
  /** Root of the deleted subtree, carrying its displayed name, slug, and slug path. */
  deletedNode?: Maybe<PublishedTree>;
  documentSource?: Maybe<DocumentTree>;
  errorReason?: Maybe<Scalars['String']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
  operation: PublishOpKind;
  /** Reads a single `Publish` that is related to this `PublishOperation`. */
  publish?: Maybe<Publish>;
  publishId: Scalars['UUID']['output'];
  rowId: Scalars['UUID']['output'];
  status: PublishOpStatus;
  symbolSource?: Maybe<SymbolTree>;
  /** For tree ops: the `DocumentTree` or `SymbolTree` row id. For `publish_content`: the `DocumentVariant` row id. For `collection` ops: the `CollectionItem` id. */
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
  | 'draft'
  | 'failed'
  | 'pending';

export type PublishTreeKind =
  | 'collection'
  | 'document'
  | 'symbol';

/** The live (published) tree structure. URL resolution reads from here. */
export type PublishedTree = Node & {
  __typename?: 'PublishedTree';
  /** The variant for this published row's document at a given moment. With `variantId`, returns that variant if it belongs to the document, else the baseline. Without it, returns the published variant whose window contains `at`. Null for folder rows or when nothing matches. */
  activeVariant?: Maybe<DocumentVariant>;
  /** Ancestor chain for this row, ordered root → self. */
  breadcrumb: PublishedTreeConnection;
  /** Reads and enables pagination through a set of `PublishedTree`. */
  childPublishedTrees: PublishedTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** Reads a single `Document` that is related to this `PublishedTree`. */
  document?: Maybe<Document>;
  documentId?: Maybe<Scalars['UUID']['output']>;
  icon?: Maybe<Scalars['String']['output']>;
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
  /** The user who last published this node. */
  publishedByUser?: Maybe<UserProfile>;
  /**
   * Resolved document content for the published row. Returns null for
   * folder rows (no document_id). `publishedSymbols` applies in draft mode
   * only (`variantId` given) and inlines published symbol content instead.
   */
  resolvedDocument?: Maybe<Scalars['JSON']['output']>;
  /** Matches the `rowId` of the corresponding `DocumentTree` node (1:1). */
  rowId: Scalars['UUID']['output'];
  slug?: Maybe<Scalars['String']['output']>;
  /** Folders are URL-transparent, so folder rows have a null `slugPath`. */
  slugPath?: Maybe<Scalars['String']['output']>;
  sortPath: Scalars['String']['output'];
  type?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
};


/** The live (published) tree structure. URL resolution reads from here. */
export type PublishedTreeActiveVariantArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The live (published) tree structure. URL resolution reads from here. */
export type PublishedTreeBreadcrumbArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


/** The live (published) tree structure. URL resolution reads from here. */
export type PublishedTreeChildPublishedTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<PublishedTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<PublishedTreeOrderBy>>;
};


/** The live (published) tree structure. URL resolution reads from here. */
export type PublishedTreeInlinedSymbolIdsArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  publishedSymbols?: InputMaybe<Scalars['Boolean']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The live (published) tree structure. URL resolution reads from here. */
export type PublishedTreeResolvedDocumentArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  publishedSymbols?: InputMaybe<Scalars['Boolean']['input']>;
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
  /** Checks for equality with the object’s `slugPath` field. */
  slugPath?: InputMaybe<Scalars['String']['input']>;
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
  | 'SLUG_PATH_ASC'
  | 'SLUG_PATH_DESC'
  | 'SORT_PATH_ASC'
  | 'SORT_PATH_DESC';

/** All input for the `purgeCollectionItem` mutation. */
export type PurgeCollectionItemInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pId?: InputMaybe<Scalars['UUID']['input']>;
  pRevision?: InputMaybe<Scalars['Int']['input']>;
};

/** The output of our `purgeCollectionItem` mutation. */
export type PurgeCollectionItemPayload = {
  __typename?: 'PurgeCollectionItemPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `CollectionItem`. May be used by Relay 1. */
  collectionItemEdge?: Maybe<CollectionItemEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<CollectionItem>;
};


/** The output of our `purgeCollectionItem` mutation. */
export type PurgeCollectionItemPayloadCollectionItemEdgeArgs = {
  orderBy?: Array<CollectionItemOrderBy>;
};

/** The root query type which gives access points into the data universe. */
export type Query = Node & {
  __typename?: 'Query';
  /** Returns the direct children of an asset tree node, ordered by `orderIndex`. Pass `null` to get root-level nodes. */
  assetChildren?: Maybe<AssetTreeConnection>;
  /**
   * Resolves a batch of assets to imgproxy-signed, secret-free delivery
   * rows for static rendering. Requests are deduped by `(id, transform)`
   * and returned in first-occurrence order. Unknown ids, deleted ids and
   * invalid transforms are skipped, so the result may be shorter than
   * `requests`; callers map back by `(id, transform)`.
   * `src`/`sources` are set only for ready image assets.
   */
  assetDelivery: Array<AssetDeliveryRow>;
  /** Reads a single `AssetFolder` using its globally unique `ID`. */
  assetFolderById?: Maybe<AssetFolder>;
  /** Lists the usable asset nodes directly inside a folder; a null `pParentId` means the tree root. `pCategory` (null = all) restricts to the given media categories and `pMime` (null = all) to exact content types. Sorted by tree order (`natural`, the default), display name, file size, content type or upload time. Use `assetSubtreeNodes` to include nested folders, or `assetSearchNodes` to match a term. Requires the `asset_read` permission. */
  assetFolderNodes?: Maybe<AssetTreeConnection>;
  /** Returns only the folder nodes of an asset subtree as a flat list, ordered for depth-first traversal. A null `pRootId` means the whole library and a null `pMaxDepth` the full depth. Assets are listed separately via `assetFolderNodes`, `assetSubtreeNodes` or `assetSearchNodes`. */
  assetFolderSubtree?: Maybe<AssetTreeConnection>;
  /** Reads a single `AssetNode` using its globally unique `ID`. */
  assetNodeById?: Maybe<AssetNode>;
  /**
   * Resolves a batch of asset ids to the assets themselves, for the picker
   * and for editor enrichment. Unknown and soft-deleted ids are skipped, so
   * the result may be shorter than `ids` and is not ordered by it; callers
   * map back by `rowId`. Empty without the `asset_read` permission.
   */
  assetPreviews: Array<Asset>;
  /** Reads a single `AssetReference` using its globally unique `ID`. */
  assetReferenceById?: Maybe<AssetReference>;
  /** Finds usable asset nodes anywhere in the tree whose filename, alt text, tags or holding folder names match `pSearch` (prefix match, all terms required). Returns nothing for a term that normalizes to no searchable text. `pCategory` and `pMime` narrow the result the same way as `assetFolderNodes`, and results follow the same order. Requires the `asset_read` permission. */
  assetSearchNodes?: Maybe<AssetTreeConnection>;
  /** Lists the usable asset nodes anywhere beneath a folder; a null `pRootId` means the whole library. `pCategory` (null = all) restricts to the given media categories. Ordered depth-first, so assets arrive grouped under the folder holding them. Use `assetFolderNodes` for one folder level at a time, or `assetSearchNodes` to match a term. Requires the `asset_read` permission. */
  assetSubtreeNodes?: Maybe<AssetTreeConnection>;
  /** Reads and enables pagination through a set of `AssetTree`. */
  assetTrees?: Maybe<AssetTreeConnection>;
  /** Accepted upload types with their size limits. */
  assetUploadConfig: AssetUploadConfig;
  /** Parts uploaded so far for a resumable multipart upload. */
  assetUploadParts: Array<AssetUploadPart>;
  /** Whether the server watermarks images, and the positions a watermark may take. */
  assetWatermarkConfig: AssetWatermarkConfig;
  /** Reads and enables pagination through a set of `Asset`. */
  assets?: Maybe<AssetConnection>;
  /** Get a single `AuditAdminDetail`. */
  auditAdminDetail?: Maybe<AuditAdminDetail>;
  /** Reads a single `AuditAdminDetail` using its globally unique `ID`. */
  auditAdminDetailById?: Maybe<AuditAdminDetail>;
  /** Reads and enables pagination through a set of `AuditAdminDetail`. */
  auditAdminDetails?: Maybe<AuditAdminDetailConnection>;
  /** Get a single `AuditAssetDetail`. */
  auditAssetDetail?: Maybe<AuditAssetDetail>;
  /** Reads a single `AuditAssetDetail` using its globally unique `ID`. */
  auditAssetDetailById?: Maybe<AuditAssetDetail>;
  /** Reads and enables pagination through a set of `AuditAssetDetail`. */
  auditAssetDetails?: Maybe<AuditAssetDetailConnection>;
  /** Reads a single `AuditAssetEvent` using its globally unique `ID`. */
  auditAssetEventById?: Maybe<AuditAssetEvent>;
  /** Reads a single `AuditAuthSettingsEvent` using its globally unique `ID`. */
  auditAuthSettingsEventById?: Maybe<AuditAuthSettingsEvent>;
  /** Reads a single `AuditCollectionItemEvent` using its globally unique `ID`. */
  auditCollectionItemEventById?: Maybe<AuditCollectionItemEvent>;
  /** The audit timeline, newest first unless `pSort` and `pDesc` say otherwise; ties break on the source row in the same direction, a cancelled draft's deletion counting as later than its creation. `pTargetId` also matches the consent events of a user. Every filter is optional; `pTo` is exclusive. `auditEventsCount` counts it. Requires the `audit_read` permission (raises otherwise). */
  auditEvents?: Maybe<AuditEventConnection>;
  /** How many timeline events `auditEvents` returns for the same filters. Requires the `audit_read` permission (raises otherwise). */
  auditEventsCount?: Maybe<Scalars['Int']['output']>;
  /** Reads a single `AuditIdentityProviderEvent` using its globally unique `ID`. */
  auditIdentityProviderEventById?: Maybe<AuditIdentityProviderEvent>;
  /** Reads and enables pagination through a set of `AuditLog`. */
  auditLogs?: Maybe<AuditLogConnection>;
  /** Reads a single `AuditOauthClientEvent` using its globally unique `ID`. */
  auditOauthClientEventById?: Maybe<AuditOauthClientEvent>;
  /** Reads a single `AuditPageEvent` using its globally unique `ID`. */
  auditPageEventById?: Maybe<AuditPageEvent>;
  /** Get a single `AuditPublishDetail`. */
  auditPublishDetail?: Maybe<AuditPublishDetail>;
  /** Reads a single `AuditPublishDetail` using its globally unique `ID`. */
  auditPublishDetailById?: Maybe<AuditPublishDetail>;
  /** Reads and enables pagination through a set of `AuditPublishDetail`. */
  auditPublishDetails?: Maybe<AuditPublishDetailConnection>;
  /** Reads a single `AuditPublishEvent` using its globally unique `ID`. */
  auditPublishEventById?: Maybe<AuditPublishEvent>;
  /** Reads a single `AuditSymbolEvent` using its globally unique `ID`. */
  auditSymbolEventById?: Maybe<AuditSymbolEvent>;
  /** Get a single `AuditTemplateDetail`. */
  auditTemplateDetail?: Maybe<AuditTemplateDetail>;
  /** Reads a single `AuditTemplateDetail` using its globally unique `ID`. */
  auditTemplateDetailById?: Maybe<AuditTemplateDetail>;
  /** Reads and enables pagination through a set of `AuditTemplateDetail`. */
  auditTemplateDetails?: Maybe<AuditTemplateDetailConnection>;
  /** Reads a single `AuditTemplateEvent` using its globally unique `ID`. */
  auditTemplateEventById?: Maybe<AuditTemplateEvent>;
  /** Reads a single `AuditUserEvent` using its globally unique `ID`. */
  auditUserEventById?: Maybe<AuditUserEvent>;
  /** Get a single `AuditVariantDetail`. */
  auditVariantDetail?: Maybe<AuditVariantDetail>;
  /** Reads a single `AuditVariantDetail` using its globally unique `ID`. */
  auditVariantDetailById?: Maybe<AuditVariantDetail>;
  /** Reads and enables pagination through a set of `AuditVariantDetail`. */
  auditVariantDetails?: Maybe<AuditVariantDetailConnection>;
  /** Reads a single `AuditVariantEvent` using its globally unique `ID`. */
  auditVariantEventById?: Maybe<AuditVariantEvent>;
  /** Whether profile pictures can be uploaded, and their limits. */
  avatarUploadConfig: AvatarUploadConfig;
  /** Get a single `Collection`. */
  collection?: Maybe<Collection>;
  /** Reads a single `Collection` using its globally unique `ID`. */
  collectionById?: Maybe<Collection>;
  /** Get a single `Collection`. */
  collectionByName?: Maybe<Collection>;
  /** Get a single `CollectionItem`. */
  collectionItem?: Maybe<CollectionItem>;
  /** Reads a single `CollectionItem` using its globally unique `ID`. */
  collectionItemById?: Maybe<CollectionItem>;
  /** References from documents and other items to the given items and to the items a delete would trash with them, ordered by referencing variant or item. Skips references among these items and from trashed documents or deleted items. Requires `content_read`. */
  collectionItemUsages?: Maybe<ContentRefConnection>;
  /** Pages of up to 100 collection queries, read like `collectionItemsList` in one statement and returned in query order; live items with `published`. */
  collectionItemsBatch: Array<CollectionItemsBatchEntry>;
  /** How many items `collectionItemsList` would match, counting up to `pCap` + 1; a result above `pCap` means "more than". */
  collectionItemsCount?: Maybe<Scalars['Int']['output']>;
  /** One page of a collection's draft items, or live items with `pPublished`. `pFilter` maps indexed fields, `$id`, `$createdAt`, `$updatedAt` and, in publishable collections, `$publishedAt` (when the live item last changed; never-published drafts have none) to a value or to a condition object: `eq`, `in` (up to 500 values), `gt`, `gte` and `lt`, `lte` test the same value; `ne` and `notIn` also match items without a value; `exists` tests for one, as `null` does for its absence; list fields match when one value fits, take `all` (every listed value present) and match `ne`/`notIn` when no value does; reference fields take `within` (an item or up to 50, and the items below them). `$or` (2 to 8 objects) and `$not` combine conditions one level deep, at most 16 in all; `$not` matches exactly the items its conditions do not. Trees add `$within` and `$notWithin` (an item or a list) and, with a slug field, `$slugPath` (e.g. `travel/islands`). `pSort` takes an indexed single-valued field, `$id`, `$createdAt`, `$updatedAt`, `$publishedAt` (publishable collections; never-published drafts last ascending), `$order` (default when sortable) or `$tree` (depth-first, default for trees); `pAfter` continues after that item, `pOffset` instead skips up to 10,000 items. `pSearch` without a sort ranks the first 5,000 matches by relevance. At most 500 items per page. */
  collectionItemsList?: Maybe<Array<Maybe<CollectionItem>>>;
  /** Reads and enables pagination through a set of `Collection`. */
  collections?: Maybe<CollectionConnection>;
  /** Collections whose live items place any of the given assets, for cache invalidation. */
  collectionsPublishingAssets?: Maybe<CollectionConnection>;
  /** Whether the request acts as a person or as a machine client. Null when not authenticated. */
  currentActorKind?: Maybe<ActorKind>;
  /** The site login settings. Requires the `user_manage` permission (raises otherwise). */
  currentAuthSettings?: Maybe<AuthSetting>;
  /** The OAuth client acting on the user's behalf, or null when the request comes from a first-party session rather than a delegated access token. */
  currentClient?: Maybe<OauthClientProfile>;
  /** Returns the OAuth client acting on the user's behalf, or null when the request comes from a first-party session rather than a delegated access token. */
  currentClientId?: Maybe<Scalars['String']['output']>;
  /** The OAuth scopes the caller could hold through its current client: a person's role within what the client may request, or a machine client's grant. Null outside bearer requests. */
  currentGrantableScopes?: Maybe<Array<Maybe<Scalars['String']['output']>>>;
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
  /** Deleted items of a collection, most recently deleted first, until purged. Needs `content_read`. */
  deletedCollectionItems?: Maybe<CollectionItemConnection>;
  /** Get a single `Document`. */
  document?: Maybe<Document>;
  /** Reads a single `Document` using its globally unique `ID`. */
  documentById?: Maybe<Document>;
  /** Reads a single `DocumentFolder` using its globally unique `ID`. */
  documentFolderById?: Maybe<DocumentFolder>;
  /** Reads a single `DocumentLinkReference` using its globally unique `ID`. */
  documentLinkReferenceById?: Maybe<DocumentLinkReference>;
  /** Resolves page row ids to the tree rows a stored link points at, in one round trip. Folder, unknown and unreadable rows are absent, so the result may be shorter than the input; map results back by `rowId`. Rejects more than 100 ids. */
  documentLinkTargets?: Maybe<DocumentTreeConnection>;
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
  /** Returns the current global draft publish, or null if none exists. Read-only. */
  draftPublish?: Maybe<Publish>;
  /** Returns all asset tree nodes in a subtree as a flat list, ordered for depth-first traversal. */
  fetchAssetSubtree?: Maybe<AssetTreeConnection>;
  /** Returns all page nodes in a subtree as a flat list, ordered for depth-first traversal. Pass `null` as root to get the entire tree. Use `pMaxDepth` to limit traversal depth. */
  fetchSubtree?: Maybe<DocumentTreeConnection>;
  /** Returns all symbol tree nodes in a subtree as a flat list, ordered for depth-first traversal. */
  fetchSymbolSubtree?: Maybe<SymbolTreeConnection>;
  /** Returns all template tree nodes in a subtree as a flat list, ordered for depth-first traversal. */
  fetchTemplateSubtree?: Maybe<TemplateTreeConnection>;
  /** Reads a single `FileAsset` using its globally unique `ID`. */
  fileAssetById?: Maybe<FileAsset>;
  /** Searches page nodes by name, slug path, metadata and draft content (prefix match, all terms required); `pType` restricts to given document types (null = all). Draft content is searched across **every** variant, so a page matches on text that exists only in a scheduled variant and is returned once regardless of how many of its variants matched. Published content is not searched, and no rows come back for a query with no searchable terms. Requires the `content_read` permission (raises otherwise). */
  findDocuments?: Maybe<DocumentTreeConnection>;
  /** Searches symbol nodes by name, slug path and draft content across every variant. Matching, ranking and the required `content_read` permission follow `findDocuments`. */
  findSymbols?: Maybe<SymbolTreeConnection>;
  /** Searches template nodes by name, slug path and draft content across every variant. Matching, ranking and the required `content_read` permission follow `findDocuments`. */
  findTemplates?: Maybe<TemplateTreeConnection>;
  /** Returns true if the current session holds the named permission (e.g. `document_publish`). */
  hasPermission?: Maybe<Scalars['Boolean']['output']>;
  /** The root query type must be a `Node` to work well with Relay 1 mutations. This just resolves to `query`. */
  id: Scalars['ID']['output'];
  /** Get a single `IdentityProvider`. */
  identityProvider?: Maybe<IdentityProvider>;
  /** Reads a single `IdentityProvider` using its globally unique `ID`. */
  identityProviderById?: Maybe<IdentityProvider>;
  /** Reads and enables pagination through a set of `IdentityProvider`. */
  identityProviders?: Maybe<IdentityProviderConnection>;
  /** Reads a single `ImageAsset` using its globally unique `ID`. */
  imageAssetById?: Maybe<ImageAsset>;
  /** Returns true if the current session has an authenticated user. */
  isAuthenticated?: Maybe<Scalars['Boolean']['output']>;
  /** Reads a single `ItemReference` using its globally unique `ID`. */
  itemReferenceById?: Maybe<ItemReference>;
  /** The most recently submitted publish (pending/applying/applied/failed), or null. */
  latestSubmittedPublish?: Maybe<Publish>;
  /** Sign-in options for the login screen. Readable without a session. */
  loginOptions?: Maybe<LoginOption>;
  /** Get a single `ManagedOauthClient`. */
  managedOauthClient?: Maybe<ManagedOauthClient>;
  /** Reads a single `ManagedOauthClient` using its globally unique `ID`. */
  managedOauthClientById?: Maybe<ManagedOauthClient>;
  /** Reads and enables pagination through a set of `ManagedOauthClient`. */
  managedOauthClients?: Maybe<ManagedOauthClientConnection>;
  /** Get a single `ManagedSession`. */
  managedSession?: Maybe<ManagedSession>;
  /** Reads a single `ManagedSession` using its globally unique `ID`. */
  managedSessionById?: Maybe<ManagedSession>;
  /** Reads and enables pagination through a set of `ManagedSession`. */
  managedSessions?: Maybe<ManagedSessionConnection>;
  /** Get a single `ManagedUser`. */
  managedUser?: Maybe<ManagedUser>;
  /** Reads a single `ManagedUser` using its globally unique `ID`. */
  managedUserById?: Maybe<ManagedUser>;
  /** Reads and enables pagination through a set of `ManagedUser`. */
  managedUsers?: Maybe<ManagedUserConnection>;
  /** Fetches an object given its globally unique `ID`. */
  node?: Maybe<Node>;
  /** The user who deleted this document. */
  orphanedDocumentDeletedByUser?: Maybe<UserProfile>;
  /** Deleted tree items with their last-known identity: soft-deleted documents and assets plus deleted folders of every tree, restored ones excluded. `nodeId` is the original tree-node id and the handle taken by the restore mutations. Page and symbol rows come from publish operations; template and asset rows from the deletion audit log. `trees` limits the result to the given trees. */
  orphanedDocuments?: Maybe<OrphanedDocumentConnection>;
  /** Reads a single `PageNode` using its globally unique `ID`. */
  pageNodeById?: Maybe<PageNode>;
  /** Enabled identity providers for the sign-in screen. Readable without a session. */
  publicIdentityProviders?: Maybe<PublicIdentityProviderConnection>;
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
  /** References from content the publish makes live to content not live after it: collection items, unpublished or unreachable linked pages, and symbols without published content. Takes the selection of `submitPublish`. Requires `publish_read`. */
  publishReferenceWarnings?: Maybe<ContentRefConnection>;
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
  /** Resolves a variant for a document. With `pVariantId`, returns that variant if it belongs to the document, else the baseline. Without it, returns the active variant for the given moment (or null if none matches). */
  resolveActiveOrDraftVariant?: Maybe<DocumentVariant>;
  /** Returns the published variant for a document whose schedule window contains the given moment (null or omitted means now()). Null when no variant matches. */
  resolveActiveVariant?: Maybe<DocumentVariant>;
  /** Resolves a slash-separated path (e.g. `marketing/hero.png`) to an asset tree node. */
  resolveAssetPath?: Maybe<AssetTree>;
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
  /** Resolves a URL path against the live (published) tree. Leading and trailing slashes are stripped; otherwise the input matches `slugPath` verbatim (URL-form text). */
  resolvePublishedPath?: Maybe<PublishedTree>;
  /**
   * Resolves a symbol by its path (e.g. `navigation/header`). Returns the
   * symbol whose resolved content reflects the published version at the given
   * moment. Symbols have no published tree mirror, so the row is read from the
   * draft symbol tree; readable with `content_read` or `content_read_published`
   * so the public renderer can resolve layout symbols by slug.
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
  /** Resolves a URL path (e.g. `/products/widgets`) to a page node. Leading and trailing slashes are stripped; the remainder matches `slugPath` verbatim (URL-form text). */
  resolveTreePath?: Maybe<DocumentTree>;
  /** People and machine clients that can appear as an audit actor, matched by the start of their name or email words; includes banned users and deleted clients. Requires the `audit_read` permission (raises otherwise). */
  searchActors?: Maybe<UserProfileConnection>;
  /** Users whose name or email starts with the given words (every word must match), optionally narrowed by role and status. Requires the `user_manage` permission (raises otherwise). */
  searchManagedUsers?: Maybe<ManagedUserConnection>;
  /** Reads a single `Symbol` using its globally unique `ID`. */
  symbolById?: Maybe<Symbol>;
  /** Returns the direct children of a symbol tree node, ordered by `orderIndex`. Pass `null` to get root-level nodes. */
  symbolChildren?: Maybe<SymbolTreeConnection>;
  /** Reads a single `SymbolFolder` using its globally unique `ID`. */
  symbolFolderById?: Maybe<SymbolFolder>;
  /** Reads a single `SymbolReference` using its globally unique `ID`. */
  symbolReferenceById?: Maybe<SymbolReference>;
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
  /** The references to the given page, symbol, template or asset tree node (with its subtree), ordered by referencing variant or collection item. With `pDanglingOnly` (default) only those a delete would break: targets another tree node keeps alive are skipped. References from documents inside the subtree or in the trash, and from deleted collection items, are always skipped. Empty for an unknown node. Requires `content_read`, plus `asset_read` for asset nodes. */
  treeNodeUsages?: Maybe<ContentRefConnection>;
  /** The variants whose published content places any of the given assets, each once. Works for callers that may not read the assets themselves, such as a cache invalidation client with `content_read_published`. */
  variantsPublishingAssets?: Maybe<DocumentVariantConnection>;
  /** Reads a single `VideoAsset` using its globally unique `ID`. */
  videoAssetById?: Maybe<VideoAsset>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAssetChildrenArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pParentId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAssetDeliveryArgs = {
  image?: InputMaybe<ImageDeliveryInput>;
  requests: Array<AssetDeliveryRequest>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAssetFolderByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAssetFolderNodesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pCategory?: InputMaybe<Array<InputMaybe<AssetCategory>>>;
  pDesc?: InputMaybe<Scalars['Boolean']['input']>;
  pMime?: InputMaybe<Array<InputMaybe<Scalars['String']['input']>>>;
  pParentId?: InputMaybe<Scalars['UUID']['input']>;
  pSort?: InputMaybe<AssetGallerySort>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAssetFolderSubtreeArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pMaxDepth?: InputMaybe<Scalars['Int']['input']>;
  pRootId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAssetNodeByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAssetPreviewsArgs = {
  ids: Array<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAssetReferenceByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAssetSearchNodesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pCategory?: InputMaybe<Array<InputMaybe<AssetCategory>>>;
  pDesc?: InputMaybe<Scalars['Boolean']['input']>;
  pMime?: InputMaybe<Array<InputMaybe<Scalars['String']['input']>>>;
  pSearch?: InputMaybe<Scalars['String']['input']>;
  pSort?: InputMaybe<AssetGallerySort>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAssetSubtreeNodesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pCategory?: InputMaybe<Array<InputMaybe<AssetCategory>>>;
  pRootId?: InputMaybe<Scalars['UUID']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAssetTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<AssetTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<AssetTreeOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAssetUploadPartsArgs = {
  assetId: Scalars['UUID']['input'];
  uploadId: Scalars['String']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAssetsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<AssetCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<AssetOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditAdminDetailArgs = {
  auditId: Scalars['UUID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditAdminDetailByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditAdminDetailsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<AuditAdminDetailCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<AuditAdminDetailOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditAssetDetailArgs = {
  auditId: Scalars['UUID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditAssetDetailByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditAssetDetailsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<AuditAssetDetailCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<AuditAssetDetailOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditAssetEventByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditAuthSettingsEventByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditCollectionItemEventByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditEventsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pAction?: InputMaybe<AuditEventAction>;
  pActorUserId?: InputMaybe<Scalars['String']['input']>;
  pDesc?: InputMaybe<Scalars['Boolean']['input']>;
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>;
  pFrom?: InputMaybe<Scalars['Datetime']['input']>;
  pPublishId?: InputMaybe<Scalars['UUID']['input']>;
  pSort?: InputMaybe<AuditEventSort>;
  pTargetId?: InputMaybe<Scalars['String']['input']>;
  pTargetKind?: InputMaybe<AuditTargetKind>;
  pTo?: InputMaybe<Scalars['Datetime']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditEventsCountArgs = {
  pAction?: InputMaybe<AuditEventAction>;
  pActorUserId?: InputMaybe<Scalars['String']['input']>;
  pDocumentId?: InputMaybe<Scalars['UUID']['input']>;
  pFrom?: InputMaybe<Scalars['Datetime']['input']>;
  pPublishId?: InputMaybe<Scalars['UUID']['input']>;
  pTargetId?: InputMaybe<Scalars['String']['input']>;
  pTargetKind?: InputMaybe<AuditTargetKind>;
  pTo?: InputMaybe<Scalars['Datetime']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditIdentityProviderEventByIdArgs = {
  id: Scalars['ID']['input'];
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
export type QueryAuditOauthClientEventByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditPageEventByIdArgs = {
  id: Scalars['ID']['input'];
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
export type QueryAuditPublishEventByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditSymbolEventByIdArgs = {
  id: Scalars['ID']['input'];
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
export type QueryAuditTemplateEventByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditUserEventByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditVariantDetailArgs = {
  auditId: Scalars['UUID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditVariantDetailByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditVariantDetailsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<AuditVariantDetailCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<AuditVariantDetailOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryAuditVariantEventByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryCollectionArgs = {
  rowId: Scalars['UUID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryCollectionByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryCollectionByNameArgs = {
  name: Scalars['String']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryCollectionItemArgs = {
  rowId: Scalars['UUID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryCollectionItemByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryCollectionItemUsagesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pItemIds?: InputMaybe<Array<InputMaybe<Scalars['UUID']['input']>>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryCollectionItemsBatchArgs = {
  published?: InputMaybe<Scalars['Boolean']['input']>;
  queries: Array<CollectionItemsRead>;
};


/** The root query type which gives access points into the data universe. */
export type QueryCollectionItemsCountArgs = {
  pCap?: InputMaybe<Scalars['Int']['input']>;
  pCollection?: InputMaybe<Scalars['String']['input']>;
  pFilter?: InputMaybe<Scalars['JSON']['input']>;
  pPublished?: InputMaybe<Scalars['Boolean']['input']>;
  pSearch?: InputMaybe<Scalars['String']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryCollectionItemsListArgs = {
  pAfter?: InputMaybe<Scalars['UUID']['input']>;
  pCollection?: InputMaybe<Scalars['String']['input']>;
  pDesc?: InputMaybe<Scalars['Boolean']['input']>;
  pFilter?: InputMaybe<Scalars['JSON']['input']>;
  pFirst?: InputMaybe<Scalars['Int']['input']>;
  pOffset?: InputMaybe<Scalars['Int']['input']>;
  pPublished?: InputMaybe<Scalars['Boolean']['input']>;
  pSearch?: InputMaybe<Scalars['String']['input']>;
  pSort?: InputMaybe<Scalars['String']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryCollectionsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<CollectionCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<CollectionOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryCollectionsPublishingAssetsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pAssetIds?: InputMaybe<Array<InputMaybe<Scalars['UUID']['input']>>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryDeletedCollectionItemsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pCollection?: InputMaybe<Scalars['String']['input']>;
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
export type QueryDocumentLinkReferenceByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryDocumentLinkTargetsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pIds: Array<InputMaybe<Scalars['UUID']['input']>>;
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
export type QueryFetchAssetSubtreeArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pMaxDepth?: InputMaybe<Scalars['Int']['input']>;
  pRootId?: InputMaybe<Scalars['UUID']['input']>;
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
export type QueryFileAssetByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryFindDocumentsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pLimit?: InputMaybe<Scalars['Int']['input']>;
  pQuery?: InputMaybe<Scalars['String']['input']>;
  pType?: InputMaybe<Array<InputMaybe<Scalars['String']['input']>>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryFindSymbolsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pLimit?: InputMaybe<Scalars['Int']['input']>;
  pQuery?: InputMaybe<Scalars['String']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryFindTemplatesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pLimit?: InputMaybe<Scalars['Int']['input']>;
  pQuery?: InputMaybe<Scalars['String']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QueryHasPermissionArgs = {
  pPermission?: InputMaybe<Permission>;
};


/** The root query type which gives access points into the data universe. */
export type QueryIdentityProviderArgs = {
  rowId: Scalars['String']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryIdentityProviderByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryIdentityProvidersArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<IdentityProviderCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<IdentityProviderOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryImageAssetByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryItemReferenceByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryManagedOauthClientArgs = {
  clientId: Scalars['String']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryManagedOauthClientByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryManagedOauthClientsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ManagedOauthClientCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<ManagedOauthClientOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryManagedSessionArgs = {
  rowId: Scalars['String']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryManagedSessionByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryManagedSessionsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ManagedSessionCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<ManagedSessionOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryManagedUserArgs = {
  rowId: Scalars['String']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryManagedUserByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryManagedUsersArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ManagedUserCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<ManagedUserOrderBy>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryNodeArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryOrphanedDocumentDeletedByUserArgs = {
  d?: InputMaybe<OrphanedDocumentInput>;
};


/** The root query type which gives access points into the data universe. */
export type QueryOrphanedDocumentsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pTrees?: InputMaybe<Array<InputMaybe<TreeKind>>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryPageNodeByIdArgs = {
  id: Scalars['ID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryPublicIdentityProvidersArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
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
export type QueryPublishReferenceWarningsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pExcludeOpIds?: InputMaybe<Array<InputMaybe<Scalars['UUID']['input']>>>;
  pOpIds?: InputMaybe<Array<InputMaybe<Scalars['UUID']['input']>>>;
  pPublishId?: InputMaybe<Scalars['UUID']['input']>;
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
export type QueryResolveAssetPathArgs = {
  pUrlPath: Scalars['String']['input'];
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
export type QuerySearchActorsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pQuery?: InputMaybe<Scalars['String']['input']>;
};


/** The root query type which gives access points into the data universe. */
export type QuerySearchManagedUsersArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pDesc?: InputMaybe<Scalars['Boolean']['input']>;
  pQuery?: InputMaybe<Scalars['String']['input']>;
  pRole?: InputMaybe<UserRole>;
  pSort?: InputMaybe<ManagedUserSort>;
  pStatus?: InputMaybe<ManagedUserStatus>;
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
export type QuerySymbolReferenceByIdArgs = {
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


/** The root query type which gives access points into the data universe. */
export type QueryTreeNodeUsagesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pDanglingOnly?: InputMaybe<Scalars['Boolean']['input']>;
  pNodeId: Scalars['UUID']['input'];
};


/** The root query type which gives access points into the data universe. */
export type QueryVariantsPublishingAssetsArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  pAssetIds?: InputMaybe<Array<InputMaybe<Scalars['UUID']['input']>>>;
};


/** The root query type which gives access points into the data universe. */
export type QueryVideoAssetByIdArgs = {
  id: Scalars['ID']['input'];
};

/** All input for the `queueCollectionItemUnpublish` mutation. */
export type QueueCollectionItemUnpublishInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `queueCollectionItemUnpublish` mutation. */
export type QueueCollectionItemUnpublishPayload = {
  __typename?: 'QueueCollectionItemUnpublishPayload';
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


/** The output of our `queueCollectionItemUnpublish` mutation. */
export type QueueCollectionItemUnpublishPayloadPublishOperationEdgeArgs = {
  orderBy?: Array<PublishOperationOrderBy>;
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

/** What content references: a `symbol` it embeds, an `asset` it places, a document it has a `link` to, or a collection `item`. */
export type ReferenceKind =
  | 'asset'
  | 'item'
  | 'link'
  | 'symbol';

/** All input for the `removeAvatar` mutation. */
export type RemoveAvatarInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `removeAvatar` mutation. */
export type RemoveAvatarPayload = {
  __typename?: 'RemoveAvatarPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Scalars['Boolean']['output']>;
};

/** All input for the `renameAssetNodeName` mutation. */
export type RenameAssetNodeNameInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewName: Scalars['String']['input'];
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `renameAssetNodeName` mutation. */
export type RenameAssetNodeNamePayload = {
  __typename?: 'RenameAssetNodeNamePayload';
  /** An edge for our `AssetTree`. May be used by Relay 1. */
  assetTreeEdge?: Maybe<AssetTreeEdge>;
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<AssetTree>;
};


/** The output of our `renameAssetNodeName` mutation. */
export type RenameAssetNodeNamePayloadAssetTreeEdgeArgs = {
  orderBy?: Array<AssetTreeOrderBy>;
};

/** All input for the `renameAssetNodeSlug` mutation. */
export type RenameAssetNodeSlugInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewSlug: Scalars['String']['input'];
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `renameAssetNodeSlug` mutation. */
export type RenameAssetNodeSlugPayload = {
  __typename?: 'RenameAssetNodeSlugPayload';
  /** An edge for our `AssetTree`. May be used by Relay 1. */
  assetTreeEdge?: Maybe<AssetTreeEdge>;
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<AssetTree>;
};


/** The output of our `renameAssetNodeSlug` mutation. */
export type RenameAssetNodeSlugPayloadAssetTreeEdgeArgs = {
  orderBy?: Array<AssetTreeOrderBy>;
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

/** All input for the `reorderAssetNode` mutation. */
export type ReorderAssetNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewOrderIndex: Scalars['String']['input'];
  pNodeId: Scalars['UUID']['input'];
};

/** The output of our `reorderAssetNode` mutation. */
export type ReorderAssetNodePayload = {
  __typename?: 'ReorderAssetNodePayload';
  /** An edge for our `AssetTree`. May be used by Relay 1. */
  assetTreeEdge?: Maybe<AssetTreeEdge>;
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<AssetTree>;
};


/** The output of our `reorderAssetNode` mutation. */
export type ReorderAssetNodePayloadAssetTreeEdgeArgs = {
  orderBy?: Array<AssetTreeOrderBy>;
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

/** All input for the `restoreCollectionItem` mutation. */
export type RestoreCollectionItemInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pData?: InputMaybe<Scalars['JSON']['input']>;
  pId?: InputMaybe<Scalars['UUID']['input']>;
  pRestoreToRoot?: InputMaybe<Scalars['Boolean']['input']>;
  pRevision?: InputMaybe<Scalars['Int']['input']>;
  pTargetParentId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `restoreCollectionItem` mutation. */
export type RestoreCollectionItemPayload = {
  __typename?: 'RestoreCollectionItemPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `CollectionItem`. May be used by Relay 1. */
  collectionItemEdge?: Maybe<CollectionItemEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<CollectionItem>;
};


/** The output of our `restoreCollectionItem` mutation. */
export type RestoreCollectionItemPayloadCollectionItemEdgeArgs = {
  orderBy?: Array<CollectionItemOrderBy>;
};

/** All input for the `restoreDeletedAssetNode` mutation. */
export type RestoreDeletedAssetNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewName?: InputMaybe<Scalars['String']['input']>;
  pNewSlug?: InputMaybe<Scalars['String']['input']>;
  pNodeId?: InputMaybe<Scalars['UUID']['input']>;
  pRestoreToRoot?: InputMaybe<Scalars['Boolean']['input']>;
  pTargetParentId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `restoreDeletedAssetNode` mutation. */
export type RestoreDeletedAssetNodePayload = {
  __typename?: 'RestoreDeletedAssetNodePayload';
  /** An edge for our `AssetTree`. May be used by Relay 1. */
  assetTreeEdge?: Maybe<AssetTreeEdge>;
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<AssetTree>;
};


/** The output of our `restoreDeletedAssetNode` mutation. */
export type RestoreDeletedAssetNodePayloadAssetTreeEdgeArgs = {
  orderBy?: Array<AssetTreeOrderBy>;
};

/** All input for the `restoreDeletedSymbolNode` mutation. */
export type RestoreDeletedSymbolNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewName?: InputMaybe<Scalars['String']['input']>;
  pNewSlug?: InputMaybe<Scalars['String']['input']>;
  pNodeId?: InputMaybe<Scalars['UUID']['input']>;
  pRestoreToRoot?: InputMaybe<Scalars['Boolean']['input']>;
  pTargetParentId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `restoreDeletedSymbolNode` mutation. */
export type RestoreDeletedSymbolNodePayload = {
  __typename?: 'RestoreDeletedSymbolNodePayload';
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


/** The output of our `restoreDeletedSymbolNode` mutation. */
export type RestoreDeletedSymbolNodePayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>;
};

/** All input for the `restoreDeletedTemplateNode` mutation. */
export type RestoreDeletedTemplateNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewName?: InputMaybe<Scalars['String']['input']>;
  pNewSlug?: InputMaybe<Scalars['String']['input']>;
  pNodeId?: InputMaybe<Scalars['UUID']['input']>;
  pRestoreToRoot?: InputMaybe<Scalars['Boolean']['input']>;
  pTargetParentId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `restoreDeletedTemplateNode` mutation. */
export type RestoreDeletedTemplateNodePayload = {
  __typename?: 'RestoreDeletedTemplateNodePayload';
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


/** The output of our `restoreDeletedTemplateNode` mutation. */
export type RestoreDeletedTemplateNodePayloadTemplateTreeEdgeArgs = {
  orderBy?: Array<TemplateTreeOrderBy>;
};

/** All input for the `restoreDeletedTreeNode` mutation. */
export type RestoreDeletedTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pNewName?: InputMaybe<Scalars['String']['input']>;
  pNewSlug?: InputMaybe<Scalars['String']['input']>;
  pNodeId?: InputMaybe<Scalars['UUID']['input']>;
  pRestoreToRoot?: InputMaybe<Scalars['Boolean']['input']>;
  pTargetParentId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `restoreDeletedTreeNode` mutation. */
export type RestoreDeletedTreeNodePayload = {
  __typename?: 'RestoreDeletedTreeNodePayload';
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


/** The output of our `restoreDeletedTreeNode` mutation. */
export type RestoreDeletedTreeNodePayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>;
};

/** All input for the `restoreDocumentContent` mutation. */
export type RestoreDocumentContentInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pHistoryId?: InputMaybe<Scalars['UUID']['input']>;
  pVariantId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `restoreDocumentContent` mutation. */
export type RestoreDocumentContentPayload = {
  __typename?: 'RestoreDocumentContentPayload';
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


/** The output of our `restoreDocumentContent` mutation. */
export type RestoreDocumentContentPayloadDocumentVariantEdgeArgs = {
  orderBy?: Array<DocumentVariantOrderBy>;
};

export type RetryAssetProcessingPayload = {
  __typename?: 'RetryAssetProcessingPayload';
  asset?: Maybe<Asset>;
};

/** All input for the `revertPublishOperation` mutation. */
export type RevertPublishOperationInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pOpId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `revertPublishOperation` mutation. */
export type RevertPublishOperationPayload = {
  __typename?: 'RevertPublishOperationPayload';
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


/** The output of our `revertPublishOperation` mutation. */
export type RevertPublishOperationPayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>;
};

/** All input for the `revertSymbolPublishOperation` mutation. */
export type RevertSymbolPublishOperationInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pOpId?: InputMaybe<Scalars['UUID']['input']>;
};

/** The output of our `revertSymbolPublishOperation` mutation. */
export type RevertSymbolPublishOperationPayload = {
  __typename?: 'RevertSymbolPublishOperationPayload';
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


/** The output of our `revertSymbolPublishOperation` mutation. */
export type RevertSymbolPublishOperationPayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>;
};

/** All input for the `revokeInvite` mutation. */
export type RevokeInviteInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pUserId?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `revokeInvite` mutation. */
export type RevokeInvitePayload = {
  __typename?: 'RevokeInvitePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Scalars['Boolean']['output']>;
};

/** All input for the `revokeUserSessions` mutation. */
export type RevokeUserSessionsInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pUserId?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `revokeUserSessions` mutation. */
export type RevokeUserSessionsPayload = {
  __typename?: 'RevokeUserSessionsPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Scalars['Int']['output']>;
};

/** All input for the `setIdentityProviderEnabled` mutation. */
export type SetIdentityProviderEnabledInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  pId?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `setIdentityProviderEnabled` mutation. */
export type SetIdentityProviderEnabledPayload = {
  __typename?: 'SetIdentityProviderEnabledPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `IdentityProvider`. May be used by Relay 1. */
  identityProviderEdge?: Maybe<IdentityProviderEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<IdentityProvider>;
};


/** The output of our `setIdentityProviderEnabled` mutation. */
export type SetIdentityProviderEnabledPayloadIdentityProviderEdgeArgs = {
  orderBy?: Array<IdentityProviderOrderBy>;
};

/** All input for the `setOauthClientDisabled` mutation. */
export type SetOauthClientDisabledInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pClientId?: InputMaybe<Scalars['String']['input']>;
  pDisabled?: InputMaybe<Scalars['Boolean']['input']>;
};

/** The output of our `setOauthClientDisabled` mutation. */
export type SetOauthClientDisabledPayload = {
  __typename?: 'SetOauthClientDisabledPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `ManagedOauthClient`. May be used by Relay 1. */
  managedOauthClientEdge?: Maybe<ManagedOauthClientEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<ManagedOauthClient>;
};


/** The output of our `setOauthClientDisabled` mutation. */
export type SetOauthClientDisabledPayloadManagedOauthClientEdgeArgs = {
  orderBy?: Array<ManagedOauthClientOrderBy>;
};

/** All input for the `setUserRole` mutation. */
export type SetUserRoleInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pRole?: InputMaybe<UserRole>;
  pUserId?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `setUserRole` mutation. */
export type SetUserRolePayload = {
  __typename?: 'SetUserRolePayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `ManagedUser`. May be used by Relay 1. */
  managedUserEdge?: Maybe<ManagedUserEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<ManagedUser>;
};


/** The output of our `setUserRole` mutation. */
export type SetUserRolePayloadManagedUserEdgeArgs = {
  orderBy?: Array<ManagedUserOrderBy>;
};

export type SignAssetPartPayload = {
  __typename?: 'SignAssetPartPayload';
  expiresAt: Scalars['Datetime']['output'];
  url: Scalars['String']['output'];
};

/** All input for the `submitPublish` mutation. */
export type SubmitPublishInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pComment?: InputMaybe<Scalars['String']['input']>;
  pExcludeOpIds?: InputMaybe<Array<InputMaybe<Scalars['UUID']['input']>>>;
  pOpIds?: InputMaybe<Array<InputMaybe<Scalars['UUID']['input']>>>;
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
  /** Event stream for asset rows (insert/update/delete). With content_read_published alone only updates of assets placed in published content arrive, and the asset field is null. */
  assetChanged?: Maybe<AssetChangedPayload>;
  /** Event stream for a single asset, scoped by id. */
  assetChangedById?: Maybe<AssetChangedPayload>;
  /** Event stream for asset_tree rows (insert/update/delete). */
  assetTreeChanged?: Maybe<AssetTreeChangedPayload>;
  /** Changes of a collection, one event per write statement: every write of a collection without a publish flow, and draft writes of a publishable collection that queue no publish operation (its live changes come through `publishChanged`). `collection` is null for collections the session may not read. */
  collectionChanged?: Maybe<CollectionChangedPayload>;
  /** Signal that a content restore landed for a document. */
  documentContentRestored?: Maybe<DocumentContentRestoredPayload>;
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
  /**
   * Announces changed publish operations once per publish and transaction.
   * Content syncs of a pending draft op are not announced.
   */
  publishOperationChanged?: Maybe<PublishOperationChangedPayload>;
  /** Event stream for symbol_tree rows (insert/update/delete). */
  symbolTreeChanged?: Maybe<SymbolTreeChangedPayload>;
  /** Event stream for template_tree rows (insert/update/delete). */
  templateTreeChanged?: Maybe<TemplateTreeChangedPayload>;
};


/** The root subscription type: contains realtime events you can subscribe to with the `subscription` operation. */
export type SubscriptionAssetChangedByIdArgs = {
  assetId: Scalars['UUID']['input'];
};


/** The root subscription type: contains realtime events you can subscribe to with the `subscription` operation. */
export type SubscriptionDocumentContentRestoredArgs = {
  documentId: Scalars['UUID']['input'];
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
  /** The user who created this node. */
  createdByUser?: Maybe<UserProfile>;
  /** The active variant for this symbol right now, falling back to the baseline if nothing is currently published. Null for folder rows. */
  defaultVariant?: Maybe<DocumentVariant>;
  /** Reads a single `Document` that is related to this `SymbolTree`. */
  document?: Maybe<Document>;
  /** Reference to the symbol document. Required for symbol nodes, null for folders. */
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** Optional icon key from the editor icon registry. Null uses the default symbol or folder icon. */
  icon?: Maybe<Scalars['String']['output']>;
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
  /** Hierarchical path identifier for tree traversal. */
  path: Scalars['LTree']['output'];
  /**
   * The fully resolved symbol content as JSON. Nested symbol references are
   * inlined recursively. `publishedSymbols` applies in draft mode only and
   * inlines published symbol content instead. Only computed when requested.
   */
  resolvedDocument?: Maybe<Scalars['JSON']['output']>;
  /** Unique identifier for the symbol tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings (e.g. `header`, `cta.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Slug path for symbol resolution (e.g. `navigation/header`). URL-form text — `/`-separated. */
  slugPath: Scalars['String']['output'];
  /** Sort key for stable tree ordering. */
  sortPath: Scalars['String']['output'];
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
  /** The user who last modified this node. */
  updatedByUser?: Maybe<UserProfile>;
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
  publishedSymbols?: InputMaybe<Scalars['Boolean']['input']>;
  variantId?: InputMaybe<Scalars['UUID']['input']>;
};


/** A hierarchical tree for organizing reusable symbols. */
export type SymbolResolvedDocumentArgs = {
  at?: InputMaybe<Scalars['Datetime']['input']>;
  publishedSymbols?: InputMaybe<Scalars['Boolean']['input']>;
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
  /** The user who created this node. */
  createdByUser?: Maybe<UserProfile>;
  /** The active variant for this symbol right now, falling back to the baseline if nothing is currently published. Null for folder rows. */
  defaultVariant?: Maybe<DocumentVariant>;
  /** Optional icon key from the editor icon registry. Null uses the default symbol or folder icon. */
  icon?: Maybe<Scalars['String']['output']>;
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
  /** Hierarchical path identifier for tree traversal. */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the symbol tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings (e.g. `header`, `cta.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Slug path for symbol resolution (e.g. `navigation/header`). URL-form text — `/`-separated. */
  slugPath: Scalars['String']['output'];
  /** Sort key for stable tree ordering. */
  sortPath: Scalars['String']['output'];
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
  /** The user who last modified this node. */
  updatedByUser?: Maybe<UserProfile>;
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

/** One thing a document variant or a collection item references, typed by what it points at. Maintained by the server from the content; read it through `DocumentVariant.references`, `CollectionItem.references` and the `usages` of assets, documents and items. */
export type SymbolReference = ContentRef & Node & {
  __typename?: 'SymbolReference';
  /** Reads a single `Document` that is related to this `ContentRef`. */
  document?: Maybe<Document>;
  /** The referenced symbol or linked document. Null for other kinds. */
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** True while the draft holds the reference. */
  inDraft: Scalars['Boolean']['output'];
  /** True while the live content holds the reference. The only rows visible with `content_read_published` alone. */
  inPublished: Scalars['Boolean']['output'];
  /** Reference type discriminator: `symbol`, `asset`, `link` or `item`. */
  kind: ReferenceKind;
  rowId: Scalars['UUID']['output'];
  /** Reads a single `CollectionItem` that is related to this `ContentRef`. */
  sourceItem?: Maybe<CollectionItem>;
  /** The collection item whose data holds the reference. Null when a variant holds it. */
  sourceItemId?: Maybe<Scalars['UUID']['output']>;
  /** Reads a single `DocumentVariant` that is related to this `ContentRef`. */
  variant?: Maybe<DocumentVariant>;
  /** The variant whose content holds the reference. Null when a collection item holds it. */
  variantId?: Maybe<Scalars['UUID']['output']>;
};

/** A hierarchical tree for organizing reusable symbols. */
export type SymbolTree = {
  /** Reads and enables pagination through a set of `SymbolTree`. */
  childSymbolTrees: SymbolTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** Optional icon key from the editor icon registry. Null uses the default symbol or folder icon. */
  icon?: Maybe<Scalars['String']['output']>;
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
  /** Hierarchical path identifier for tree traversal. */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the symbol tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings (e.g. `header`, `cta.v2`). Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Slug path for symbol resolution (e.g. `navigation/header`). URL-form text — `/`-separated. */
  slugPath: Scalars['String']['output'];
  /** Sort key for stable tree ordering. */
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

export type SyncContentIndexSpecInput = {
  /** The spec `buildContentIndexSpec` derives from the app's schemas. */
  spec: Scalars['JSON']['input'];
};

export type SyncContentIndexSpecPayload = {
  __typename?: 'SyncContentIndexSpecPayload';
  /** How many component types, document types and collections changed; their content is reindexed in the background. */
  changed: Scalars['Int']['output'];
};

/** A hierarchical tree for organizing page templates. */
export type Template = Node & TemplateTree & {
  __typename?: 'Template';
  /** Reads and enables pagination through a set of `TemplateTree`. */
  childTemplateTrees: TemplateTreeConnection;
  createdAt: Scalars['Datetime']['output'];
  /** User who created this node. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** The user who created this node. */
  createdByUser?: Maybe<UserProfile>;
  /** The baseline variant holding this template's content. Null for folder rows. */
  defaultVariant?: Maybe<DocumentVariant>;
  /** Reads a single `Document` that is related to this `TemplateTree`. */
  document?: Maybe<Document>;
  /** Reference to the template document. Required for template nodes, null for folders. */
  documentId?: Maybe<Scalars['UUID']['output']>;
  /** Optional icon key from the editor icon registry. Null uses the default template or folder icon. */
  icon?: Maybe<Scalars['String']['output']>;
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
  /** Hierarchical path identifier for tree traversal. */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the template tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings. Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Slug path for template resolution (URL-form, `/`-separated). */
  slugPath: Scalars['String']['output'];
  /** Sort key for stable tree ordering. */
  sortPath: Scalars['String']['output'];
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
  /** The user who last modified this node. */
  updatedByUser?: Maybe<UserProfile>;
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
  /** The user who created this node. */
  createdByUser?: Maybe<UserProfile>;
  /** The baseline variant holding this template's content. Null for folder rows. */
  defaultVariant?: Maybe<DocumentVariant>;
  /** Optional icon key from the editor icon registry. Null uses the default template or folder icon. */
  icon?: Maybe<Scalars['String']['output']>;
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
  /** Hierarchical path identifier for tree traversal. */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the template tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings. Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Slug path for template resolution (URL-form, `/`-separated). */
  slugPath: Scalars['String']['output'];
  /** Sort key for stable tree ordering. */
  sortPath: Scalars['String']['output'];
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified this node. */
  updatedBy?: Maybe<Scalars['String']['output']>;
  /** The user who last modified this node. */
  updatedByUser?: Maybe<UserProfile>;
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
  /** Optional icon key from the editor icon registry. Null uses the default template or folder icon. */
  icon?: Maybe<Scalars['String']['output']>;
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
  /** Hierarchical path identifier for tree traversal. */
  path: Scalars['LTree']['output'];
  /** Unique identifier for the template tree node. */
  rowId: Scalars['UUID']['output'];
  /** URL-friendly identifier, unique among siblings. Allowed chars: `[a-z0-9._~-]`, must start and end alphanumeric (or be a single alphanumeric). */
  slug: Scalars['String']['output'];
  /** Slug path for template resolution (URL-form, `/`-separated). */
  slugPath: Scalars['String']['output'];
  /** Sort key for stable tree ordering. */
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

/**
 * Every content tree, including the asset tree, which never publishes.
 * `publish_tree_kind` holds the trees that publish, plus collections.
 */
export type TreeKind =
  | 'asset'
  | 'document'
  | 'symbol'
  | 'template';

/** All input for the `unbanUser` mutation. */
export type UnbanUserInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pUserId?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `unbanUser` mutation. */
export type UnbanUserPayload = {
  __typename?: 'UnbanUserPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `ManagedUser`. May be used by Relay 1. */
  managedUserEdge?: Maybe<ManagedUserEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<ManagedUser>;
};


/** The output of our `unbanUser` mutation. */
export type UnbanUserPayloadManagedUserEdgeArgs = {
  orderBy?: Array<ManagedUserOrderBy>;
};

/** All input for the `updateAssetMetadata` mutation. */
export type UpdateAssetMetadataInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pAltText?: InputMaybe<Scalars['String']['input']>;
  pAssetId?: InputMaybe<Scalars['UUID']['input']>;
  pCaption?: InputMaybe<Scalars['String']['input']>;
  pCustomMetadata?: InputMaybe<Scalars['JSON']['input']>;
  pTags?: InputMaybe<Array<InputMaybe<Scalars['String']['input']>>>;
  pWatermark?: InputMaybe<Scalars['Boolean']['input']>;
  pWatermarkPosition?: InputMaybe<AssetAnchor>;
};

/** The output of our `updateAssetMetadata` mutation. */
export type UpdateAssetMetadataPayload = {
  __typename?: 'UpdateAssetMetadataPayload';
  /** An edge for our `Asset`. May be used by Relay 1. */
  assetEdge?: Maybe<AssetEdge>;
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<Asset>;
};


/** The output of our `updateAssetMetadata` mutation. */
export type UpdateAssetMetadataPayloadAssetEdgeArgs = {
  orderBy?: Array<AssetOrderBy>;
};

/** All input for the `updateAuthSettings` mutation. */
export type UpdateAuthSettingsInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pPasskeySignInEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  pPasswordSignInEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  pSecondFactorRequired?: InputMaybe<Scalars['Boolean']['input']>;
};

/** The output of our `updateAuthSettings` mutation. */
export type UpdateAuthSettingsPayload = {
  __typename?: 'UpdateAuthSettingsPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<AuthSetting>;
};

/** All input for the `updateCollectionItem` mutation. */
export type UpdateCollectionItemInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pData?: InputMaybe<Scalars['JSON']['input']>;
  pId?: InputMaybe<Scalars['UUID']['input']>;
  pRevision?: InputMaybe<Scalars['Int']['input']>;
};

/** The output of our `updateCollectionItem` mutation. */
export type UpdateCollectionItemPayload = {
  __typename?: 'UpdateCollectionItemPayload';
  /**
   * The exact same `clientMutationId` that was provided in the mutation input,
   * unchanged and unused. May be used by a client to track mutations.
   */
  clientMutationId?: Maybe<Scalars['String']['output']>;
  /** An edge for our `CollectionItem`. May be used by Relay 1. */
  collectionItemEdge?: Maybe<CollectionItemEdge>;
  /** Our root query field type. Allows us to run any query from our mutation payload. */
  query?: Maybe<Query>;
  result?: Maybe<CollectionItem>;
};


/** The output of our `updateCollectionItem` mutation. */
export type UpdateCollectionItemPayloadCollectionItemEdgeArgs = {
  orderBy?: Array<CollectionItemOrderBy>;
};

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

/** All input for the `updateSymbolNode` mutation. */
export type UpdateSymbolNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pIcon?: InputMaybe<Scalars['String']['input']>;
  pName?: InputMaybe<Scalars['String']['input']>;
  pNodeId?: InputMaybe<Scalars['UUID']['input']>;
  pSlug?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `updateSymbolNode` mutation. */
export type UpdateSymbolNodePayload = {
  __typename?: 'UpdateSymbolNodePayload';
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


/** The output of our `updateSymbolNode` mutation. */
export type UpdateSymbolNodePayloadSymbolTreeEdgeArgs = {
  orderBy?: Array<SymbolTreeOrderBy>;
};

/** All input for the `updateTemplateNode` mutation. */
export type UpdateTemplateNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pIcon?: InputMaybe<Scalars['String']['input']>;
  pName?: InputMaybe<Scalars['String']['input']>;
  pNodeId?: InputMaybe<Scalars['UUID']['input']>;
  pSlug?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `updateTemplateNode` mutation. */
export type UpdateTemplateNodePayload = {
  __typename?: 'UpdateTemplateNodePayload';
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


/** The output of our `updateTemplateNode` mutation. */
export type UpdateTemplateNodePayloadTemplateTreeEdgeArgs = {
  orderBy?: Array<TemplateTreeOrderBy>;
};

/** All input for the `updateTreeNode` mutation. */
export type UpdateTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  pIcon?: InputMaybe<Scalars['String']['input']>;
  pName?: InputMaybe<Scalars['String']['input']>;
  pNodeId?: InputMaybe<Scalars['UUID']['input']>;
  pSlug?: InputMaybe<Scalars['String']['input']>;
};

/** The output of our `updateTreeNode` mutation. */
export type UpdateTreeNodePayload = {
  __typename?: 'UpdateTreeNodePayload';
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


/** The output of our `updateTreeNode` mutation. */
export type UpdateTreeNodePayloadDocumentTreeEdgeArgs = {
  orderBy?: Array<DocumentTreeOrderBy>;
};

/** Public profile of a referenced user. */
export type UserProfile = {
  __typename?: 'UserProfile';
  image?: Maybe<Scalars['String']['output']>;
  /** Whether the profile is a person or a machine client; a machine client's profile carries the client's name. */
  kind: ActorKind;
  name?: Maybe<Scalars['String']['output']>;
  rowId?: Maybe<Scalars['String']['output']>;
};

/** A connection to a list of `UserProfile` values. */
export type UserProfileConnection = {
  __typename?: 'UserProfileConnection';
  /** A list of edges which contains the `UserProfile` and cursor to aid in pagination. */
  edges: Array<Maybe<UserProfileEdge>>;
  /** A list of `UserProfile` objects. */
  nodes: Array<Maybe<UserProfile>>;
  /** Information to aid in pagination. */
  pageInfo: PageInfo;
  /** The count of *all* `UserProfile` you could get from the connection. */
  totalCount: Scalars['Int']['output'];
};

/** A `UserProfile` edge in the connection. */
export type UserProfileEdge = {
  __typename?: 'UserProfileEdge';
  /** A cursor for use in pagination. */
  cursor?: Maybe<Scalars['Cursor']['output']>;
  /** The `UserProfile` at the end of the edge. */
  node?: Maybe<UserProfile>;
};

/** Application role of a user. Mirrors the roles in `src/lib/permissions.ts`. */
export type UserRole =
  | 'admin'
  | 'publisher'
  | 'user';

/** A media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata. */
export type VideoAsset = Asset & Node & {
  __typename?: 'VideoAsset';
  /** Alternative text. Seeded by the classifier when empty; user edits are never overwritten. */
  altText?: Maybe<Scalars['String']['output']>;
  /** Reads and enables pagination through a set of `AssetTree`. */
  assetTrees: AssetTreeConnection;
  /** Caption shown with the asset wherever a placement displays one. Null when the asset has no caption. */
  caption?: Maybe<Scalars['String']['output']>;
  /** Media category discriminating the concrete asset type. Fixed at upload start. */
  category: AssetCategory;
  /** Classifier model. Null when not classified. */
  classificationModel?: Maybe<Scalars['String']['output']>;
  /** Classifier provider (e.g. `anthropic`). Null when not classified. */
  classificationProvider?: Maybe<Scalars['String']['output']>;
  /** Progress of the automatic alt-text/tag classification. */
  classificationStatus: AssetClassificationStatus;
  /** When classification completed. Null when not classified. */
  classifiedAt?: Maybe<Scalars['Datetime']['output']>;
  /** MIME type. Declared at upload start, replaced by the server-detected type during processing. */
  contentType: Scalars['String']['output'];
  /** When the upload was started. */
  createdAt: Scalars['Datetime']['output'];
  /** User who started the upload. */
  createdBy?: Maybe<Scalars['String']['output']>;
  /** App-defined metadata as JSON, stored verbatim (max 64 KiB). */
  customMetadata: Scalars['JSON']['output'];
  /** Soft-delete marker set when the last tree node is removed; cleared on re-link. Purged after the retention window. */
  deletedAt?: Maybe<Scalars['Datetime']['output']>;
  downloadUrl?: Maybe<Scalars['String']['output']>;
  /** Duration in seconds. Null before processing. */
  durationSeconds?: Maybe<Scalars['Float']['output']>;
  /** Machine-readable failure reason. Null unless `failed`. */
  errorReason?: Maybe<AssetErrorReason>;
  /** Storage ETag captured at finalize. Null until verified. */
  etag?: Maybe<Scalars['String']['output']>;
  exif?: Maybe<AssetExif>;
  /** Pixel height. Null before processing. */
  height?: Maybe<Scalars['Int']['output']>;
  /** A globally unique identifier. Can be used in various places throughout the system to identify this single value. */
  id: Scalars['ID']['output'];
  /** Original client filename, for display and downloads only. */
  originalFilename: Scalars['String']['output'];
  previewUrl?: Maybe<Scalars['String']['output']>;
  /** Unique identifier of the asset, used as the upload key. */
  rowId: Scalars['UUID']['output'];
  /** Byte size verified at finalize. Null until verified. */
  sizeBytes?: Maybe<Scalars['BigInt']['output']>;
  /** Lifecycle state of the upload pipeline. */
  state: AssetState;
  /** Search tags. Seeded by the classifier when empty, user-editable. */
  tags: Array<Maybe<Scalars['String']['output']>>;
  thumbnailUrl?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['Datetime']['output'];
  /** User who last modified the asset. */
  updatedBy?: Maybe<Scalars['String']['output']>;
  /** Reads and enables pagination through a set of `ContentRef`. */
  usages: ContentRefConnection;
  /** Whether delivered renditions of this image carry the watermark unless a placement switches it; the public download and the library previews always follow it. Ignored for videos and files. */
  watermark: Scalars['Boolean']['output'];
  /** Where the watermark sits. Null uses the configured default position; a position the server does not allow falls back to it as well. */
  watermarkPosition?: Maybe<AssetAnchor>;
  /** Pixel width. Null before processing. */
  width?: Maybe<Scalars['Int']['output']>;
};


/** A media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata. */
export type VideoAssetAssetTreesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<AssetTreeCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<AssetTreeOrderBy>>;
};


/** A media asset (image, video or other file) in object storage. Only `ready` assets have verified bytes and complete metadata. */
export type VideoAssetUsagesArgs = {
  after?: InputMaybe<Scalars['Cursor']['input']>;
  before?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<ContentRefCondition>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  orderBy?: InputMaybe<Array<ContentRefOrderBy>>;
};

export type ManagedUserRowFragment = { __typename?: 'ManagedUser', id: string, rowId: string, name?: string | null, email?: string | null, image?: string | null, role?: UserRole | null, status?: ManagedUserStatus | null, banned?: boolean | null, banReason?: string | null, createdAt?: string | null, lastSeenAt?: string | null, hasPassword?: boolean | null, linkedProviderIds?: Array<string | null> | null } & { ' $fragmentName'?: 'ManagedUserRowFragment' };

export type AdminUsersQueryVariables = Exact<{
  query?: InputMaybe<Scalars['String']['input']>;
  role?: InputMaybe<UserRole>;
  status?: InputMaybe<ManagedUserStatus>;
  sort?: InputMaybe<ManagedUserSort>;
  desc?: InputMaybe<Scalars['Boolean']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  after?: InputMaybe<Scalars['Cursor']['input']>;
}>;


export type AdminUsersQuery = { __typename?: 'Query', searchManagedUsers?: { __typename?: 'ManagedUserConnection', totalCount: number, nodes: Array<(
      { __typename?: 'ManagedUser' }
      & { ' $fragmentRefs'?: { 'ManagedUserRowFragment': ManagedUserRowFragment } }
    ) | null>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null } } | null };

export type InviteUserMutationVariables = Exact<{
  input: InvitationInput;
}>;


export type InviteUserMutation = { __typename?: 'Mutation', inviteUser?: { __typename?: 'InviteUserPayload', user?: (
      { __typename?: 'ManagedUser' }
      & { ' $fragmentRefs'?: { 'ManagedUserRowFragment': ManagedUserRowFragment } }
    ) | null } | null };

export type ResendInviteMutationVariables = Exact<{
  userId: Scalars['String']['input'];
}>;


export type ResendInviteMutation = { __typename?: 'Mutation', resendInvite?: { __typename?: 'InviteUserPayload', user?: (
      { __typename?: 'ManagedUser' }
      & { ' $fragmentRefs'?: { 'ManagedUserRowFragment': ManagedUserRowFragment } }
    ) | null } | null };

export type RevokeInviteMutationVariables = Exact<{
  userId: Scalars['String']['input'];
}>;


export type RevokeInviteMutation = { __typename?: 'Mutation', revokeInvite?: { __typename?: 'RevokeInvitePayload', result?: boolean | null } | null };

export type SetUserRoleMutationVariables = Exact<{
  userId: Scalars['String']['input'];
  role: UserRole;
}>;


export type SetUserRoleMutation = { __typename?: 'Mutation', setUserRole?: { __typename?: 'SetUserRolePayload', result?: (
      { __typename?: 'ManagedUser' }
      & { ' $fragmentRefs'?: { 'ManagedUserRowFragment': ManagedUserRowFragment } }
    ) | null } | null };

export type BanUserMutationVariables = Exact<{
  userId: Scalars['String']['input'];
  reason?: InputMaybe<Scalars['String']['input']>;
  expiresAt?: InputMaybe<Scalars['Datetime']['input']>;
}>;


export type BanUserMutation = { __typename?: 'Mutation', banUser?: { __typename?: 'BanUserPayload', result?: (
      { __typename?: 'ManagedUser' }
      & { ' $fragmentRefs'?: { 'ManagedUserRowFragment': ManagedUserRowFragment } }
    ) | null } | null };

export type UnbanUserMutationVariables = Exact<{
  userId: Scalars['String']['input'];
}>;


export type UnbanUserMutation = { __typename?: 'Mutation', unbanUser?: { __typename?: 'UnbanUserPayload', result?: (
      { __typename?: 'ManagedUser' }
      & { ' $fragmentRefs'?: { 'ManagedUserRowFragment': ManagedUserRowFragment } }
    ) | null } | null };

export type RevokeUserSessionsMutationVariables = Exact<{
  userId: Scalars['String']['input'];
}>;


export type RevokeUserSessionsMutation = { __typename?: 'Mutation', revokeUserSessions?: { __typename?: 'RevokeUserSessionsPayload', result?: number | null } | null };

export type DeleteUserMutationVariables = Exact<{
  userId: Scalars['String']['input'];
}>;


export type DeleteUserMutation = { __typename?: 'Mutation', deleteUser?: { __typename?: 'DeleteUserPayload', result?: boolean | null } | null };

export type IdentityProviderRowFragment = { __typename?: 'IdentityProvider', id: string, rowId: string, providerId?: string | null, displayName?: string | null, issuer?: string | null, enabled?: boolean | null, allowedDomains?: Array<string | null> | null, roleMapping?: unknown | null, clientId?: string | null, hasClientSecret?: boolean | null, scopes?: Array<string | null> | null, pkce?: boolean | null, callbackUrl: string } & { ' $fragmentName'?: 'IdentityProviderRowFragment' };

export type AdminIdentityProvidersQueryVariables = Exact<{ [key: string]: never; }>;


export type AdminIdentityProvidersQuery = { __typename?: 'Query', identityProviders?: { __typename?: 'IdentityProviderConnection', nodes: Array<(
      { __typename?: 'IdentityProvider' }
      & { ' $fragmentRefs'?: { 'IdentityProviderRowFragment': IdentityProviderRowFragment } }
    ) | null> } | null };

export type CreateIdentityProviderMutationVariables = Exact<{
  input: IdentityProviderConfigInput;
}>;


export type CreateIdentityProviderMutation = { __typename?: 'Mutation', createIdentityProvider?: { __typename?: 'IdentityProviderPayload', identityProvider?: (
      { __typename?: 'IdentityProvider' }
      & { ' $fragmentRefs'?: { 'IdentityProviderRowFragment': IdentityProviderRowFragment } }
    ) | null } | null };

export type UpdateIdentityProviderMutationVariables = Exact<{
  id: Scalars['String']['input'];
  input: IdentityProviderConfigInput;
}>;


export type UpdateIdentityProviderMutation = { __typename?: 'Mutation', updateIdentityProvider?: { __typename?: 'IdentityProviderPayload', identityProvider?: (
      { __typename?: 'IdentityProvider' }
      & { ' $fragmentRefs'?: { 'IdentityProviderRowFragment': IdentityProviderRowFragment } }
    ) | null } | null };

export type SetIdentityProviderEnabledMutationVariables = Exact<{
  id: Scalars['String']['input'];
  enabled: Scalars['Boolean']['input'];
}>;


export type SetIdentityProviderEnabledMutation = { __typename?: 'Mutation', setIdentityProviderEnabled?: { __typename?: 'SetIdentityProviderEnabledPayload', result?: (
      { __typename?: 'IdentityProvider' }
      & { ' $fragmentRefs'?: { 'IdentityProviderRowFragment': IdentityProviderRowFragment } }
    ) | null } | null };

export type DeleteIdentityProviderMutationVariables = Exact<{
  id: Scalars['String']['input'];
}>;


export type DeleteIdentityProviderMutation = { __typename?: 'Mutation', deleteIdentityProvider?: { __typename?: 'DeleteIdentityProviderPayload', result?: boolean | null } | null };

export type OauthClientRowFragment = { __typename?: 'ManagedOauthClient', id: string, clientId: string, name?: string | null, kind?: OauthClientKind | null, disabled?: boolean | null, scopes?: Array<string | null> | null, hasSecret?: boolean | null, redirectUris?: Array<string | null> | null, applicationType?: string | null, skipConsent?: boolean | null, tokenEndpointAuthMethod?: string | null, jwks?: unknown | null, jwksUri?: string | null, createdAt?: string | null, owner?: { __typename?: 'UserProfile', rowId?: string | null, name?: string | null, image?: string | null, kind: ActorKind } | null } & { ' $fragmentName'?: 'OauthClientRowFragment' };

export type AdminOauthClientsQueryVariables = Exact<{ [key: string]: never; }>;


export type AdminOauthClientsQuery = { __typename?: 'Query', managedOauthClients?: { __typename?: 'ManagedOauthClientConnection', nodes: Array<(
      { __typename?: 'ManagedOauthClient' }
      & { ' $fragmentRefs'?: { 'OauthClientRowFragment': OauthClientRowFragment } }
    ) | null> } | null };

export type CreateOauthClientMutationVariables = Exact<{
  input: OauthClientInput;
}>;


export type CreateOauthClientMutation = { __typename?: 'Mutation', createOauthClient?: { __typename?: 'OauthClientSecretPayload', clientSecret?: string | null, client?: (
      { __typename?: 'ManagedOauthClient', clientId: string, name?: string | null }
      & { ' $fragmentRefs'?: { 'OauthClientRowFragment': OauthClientRowFragment } }
    ) | null } | null };

export type UpdateOauthClientMutationVariables = Exact<{
  clientId: Scalars['String']['input'];
  input: OauthClientUpdateInput;
}>;


export type UpdateOauthClientMutation = { __typename?: 'Mutation', updateOauthClient?: { __typename?: 'OauthClientPayload', client?: (
      { __typename?: 'ManagedOauthClient' }
      & { ' $fragmentRefs'?: { 'OauthClientRowFragment': OauthClientRowFragment } }
    ) | null } | null };

export type RotateClientSecretMutationVariables = Exact<{
  clientId: Scalars['String']['input'];
}>;


export type RotateClientSecretMutation = { __typename?: 'Mutation', rotateClientSecret?: { __typename?: 'OauthClientSecretPayload', clientSecret?: string | null, client?: (
      { __typename?: 'ManagedOauthClient' }
      & { ' $fragmentRefs'?: { 'OauthClientRowFragment': OauthClientRowFragment } }
    ) | null } | null };

export type SetOauthClientDisabledMutationVariables = Exact<{
  clientId: Scalars['String']['input'];
  disabled: Scalars['Boolean']['input'];
}>;


export type SetOauthClientDisabledMutation = { __typename?: 'Mutation', setOauthClientDisabled?: { __typename?: 'SetOauthClientDisabledPayload', result?: (
      { __typename?: 'ManagedOauthClient' }
      & { ' $fragmentRefs'?: { 'OauthClientRowFragment': OauthClientRowFragment } }
    ) | null } | null };

export type DeleteOauthClientMutationVariables = Exact<{
  clientId: Scalars['String']['input'];
}>;


export type DeleteOauthClientMutation = { __typename?: 'Mutation', deleteOauthClient?: { __typename?: 'DeleteOauthClientPayload', result?: boolean | null } | null };

export type AuthSettingsRowFragment = { __typename?: 'AuthSetting', passwordSignInEnabled?: boolean | null, passwordSignInBlockers?: Array<PasswordSignInBlocker | null> | null, secondFactorRequired?: boolean | null, canRequireSecondFactor?: boolean | null, passkeySignInEnabled?: boolean | null } & { ' $fragmentName'?: 'AuthSettingsRowFragment' };

export type AdminAuthSettingsQueryVariables = Exact<{ [key: string]: never; }>;


export type AdminAuthSettingsQuery = { __typename?: 'Query', currentAuthSettings?: (
    { __typename?: 'AuthSetting' }
    & { ' $fragmentRefs'?: { 'AuthSettingsRowFragment': AuthSettingsRowFragment } }
  ) | null };

export type UpdateAuthSettingsMutationVariables = Exact<{
  passwordSignIn: Scalars['Boolean']['input'];
  secondFactor: Scalars['Boolean']['input'];
  passkeySignIn: Scalars['Boolean']['input'];
}>;


export type UpdateAuthSettingsMutation = { __typename?: 'Mutation', updateAuthSettings?: { __typename?: 'UpdateAuthSettingsPayload', result?: (
      { __typename?: 'AuthSetting' }
      & { ' $fragmentRefs'?: { 'AuthSettingsRowFragment': AuthSettingsRowFragment } }
    ) | null } | null };

type AuditEventRow_AuditAssetEvent_Fragment = { __typename: 'AuditAssetEvent', assetId?: string | null, nodeId?: string | null, slugPath?: string | null, nodeType?: string | null, id: string, rowId: string, occurredAt?: string | null, targetKind?: AuditTargetKind | null, action?: AuditEventAction | null, auditAction?: AuditAction | null, targetId?: string | null, name?: string | null, auditId?: string | null, summary?: unknown | null, viaClientId?: string | null, actor?: { __typename?: 'UserProfile', rowId?: string | null, name?: string | null, image?: string | null, kind: ActorKind } | null, viaClient?: { __typename?: 'OauthClientProfile', name?: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditAssetEvent_Fragment' };

type AuditEventRow_AuditAuthSettingsEvent_Fragment = { __typename: 'AuditAuthSettingsEvent', id: string, rowId: string, occurredAt?: string | null, targetKind?: AuditTargetKind | null, action?: AuditEventAction | null, auditAction?: AuditAction | null, targetId?: string | null, name?: string | null, auditId?: string | null, summary?: unknown | null, viaClientId?: string | null, actor?: { __typename?: 'UserProfile', rowId?: string | null, name?: string | null, image?: string | null, kind: ActorKind } | null, viaClient?: { __typename?: 'OauthClientProfile', name?: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditAuthSettingsEvent_Fragment' };

type AuditEventRow_AuditCollectionItemEvent_Fragment = { __typename: 'AuditCollectionItemEvent', publishId?: string | null, id: string, rowId: string, occurredAt?: string | null, targetKind?: AuditTargetKind | null, action?: AuditEventAction | null, auditAction?: AuditAction | null, targetId?: string | null, name?: string | null, auditId?: string | null, summary?: unknown | null, viaClientId?: string | null, actor?: { __typename?: 'UserProfile', rowId?: string | null, name?: string | null, image?: string | null, kind: ActorKind } | null, viaClient?: { __typename?: 'OauthClientProfile', name?: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditCollectionItemEvent_Fragment' };

type AuditEventRow_AuditIdentityProviderEvent_Fragment = { __typename: 'AuditIdentityProviderEvent', targetProviderId?: string | null, id: string, rowId: string, occurredAt?: string | null, targetKind?: AuditTargetKind | null, action?: AuditEventAction | null, auditAction?: AuditAction | null, targetId?: string | null, name?: string | null, auditId?: string | null, summary?: unknown | null, viaClientId?: string | null, actor?: { __typename?: 'UserProfile', rowId?: string | null, name?: string | null, image?: string | null, kind: ActorKind } | null, viaClient?: { __typename?: 'OauthClientProfile', name?: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditIdentityProviderEvent_Fragment' };

type AuditEventRow_AuditOauthClientEvent_Fragment = { __typename: 'AuditOauthClientEvent', targetClientId?: string | null, targetUserId?: string | null, id: string, rowId: string, occurredAt?: string | null, targetKind?: AuditTargetKind | null, action?: AuditEventAction | null, auditAction?: AuditAction | null, targetId?: string | null, name?: string | null, auditId?: string | null, summary?: unknown | null, viaClientId?: string | null, actor?: { __typename?: 'UserProfile', rowId?: string | null, name?: string | null, image?: string | null, kind: ActorKind } | null, viaClient?: { __typename?: 'OauthClientProfile', name?: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditOauthClientEvent_Fragment' };

type AuditEventRow_AuditPageEvent_Fragment = { __typename: 'AuditPageEvent', documentId?: string | null, nodeId?: string | null, slugPath?: string | null, nodeType?: string | null, publishId?: string | null, variantId?: string | null, id: string, rowId: string, occurredAt?: string | null, targetKind?: AuditTargetKind | null, action?: AuditEventAction | null, auditAction?: AuditAction | null, targetId?: string | null, name?: string | null, auditId?: string | null, summary?: unknown | null, viaClientId?: string | null, actor?: { __typename?: 'UserProfile', rowId?: string | null, name?: string | null, image?: string | null, kind: ActorKind } | null, viaClient?: { __typename?: 'OauthClientProfile', name?: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditPageEvent_Fragment' };

type AuditEventRow_AuditPublishEvent_Fragment = { __typename: 'AuditPublishEvent', publishId?: string | null, id: string, rowId: string, occurredAt?: string | null, targetKind?: AuditTargetKind | null, action?: AuditEventAction | null, auditAction?: AuditAction | null, targetId?: string | null, name?: string | null, auditId?: string | null, summary?: unknown | null, viaClientId?: string | null, actor?: { __typename?: 'UserProfile', rowId?: string | null, name?: string | null, image?: string | null, kind: ActorKind } | null, viaClient?: { __typename?: 'OauthClientProfile', name?: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditPublishEvent_Fragment' };

type AuditEventRow_AuditSymbolEvent_Fragment = { __typename: 'AuditSymbolEvent', documentId?: string | null, nodeId?: string | null, slugPath?: string | null, nodeType?: string | null, publishId?: string | null, variantId?: string | null, id: string, rowId: string, occurredAt?: string | null, targetKind?: AuditTargetKind | null, action?: AuditEventAction | null, auditAction?: AuditAction | null, targetId?: string | null, name?: string | null, auditId?: string | null, summary?: unknown | null, viaClientId?: string | null, actor?: { __typename?: 'UserProfile', rowId?: string | null, name?: string | null, image?: string | null, kind: ActorKind } | null, viaClient?: { __typename?: 'OauthClientProfile', name?: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditSymbolEvent_Fragment' };

type AuditEventRow_AuditTemplateEvent_Fragment = { __typename: 'AuditTemplateEvent', documentId?: string | null, nodeId?: string | null, slugPath?: string | null, nodeType?: string | null, id: string, rowId: string, occurredAt?: string | null, targetKind?: AuditTargetKind | null, action?: AuditEventAction | null, auditAction?: AuditAction | null, targetId?: string | null, name?: string | null, auditId?: string | null, summary?: unknown | null, viaClientId?: string | null, actor?: { __typename?: 'UserProfile', rowId?: string | null, name?: string | null, image?: string | null, kind: ActorKind } | null, viaClient?: { __typename?: 'OauthClientProfile', name?: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditTemplateEvent_Fragment' };

type AuditEventRow_AuditUserEvent_Fragment = { __typename: 'AuditUserEvent', targetUserId?: string | null, id: string, rowId: string, occurredAt?: string | null, targetKind?: AuditTargetKind | null, action?: AuditEventAction | null, auditAction?: AuditAction | null, targetId?: string | null, name?: string | null, auditId?: string | null, summary?: unknown | null, viaClientId?: string | null, actor?: { __typename?: 'UserProfile', rowId?: string | null, name?: string | null, image?: string | null, kind: ActorKind } | null, viaClient?: { __typename?: 'OauthClientProfile', name?: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditUserEvent_Fragment' };

type AuditEventRow_AuditVariantEvent_Fragment = { __typename: 'AuditVariantEvent', documentId?: string | null, variantId?: string | null, id: string, rowId: string, occurredAt?: string | null, targetKind?: AuditTargetKind | null, action?: AuditEventAction | null, auditAction?: AuditAction | null, targetId?: string | null, name?: string | null, auditId?: string | null, summary?: unknown | null, viaClientId?: string | null, actor?: { __typename?: 'UserProfile', rowId?: string | null, name?: string | null, image?: string | null, kind: ActorKind } | null, viaClient?: { __typename?: 'OauthClientProfile', name?: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditVariantEvent_Fragment' };

export type AuditEventRowFragment =
  | AuditEventRow_AuditAssetEvent_Fragment
  | AuditEventRow_AuditAuthSettingsEvent_Fragment
  | AuditEventRow_AuditCollectionItemEvent_Fragment
  | AuditEventRow_AuditIdentityProviderEvent_Fragment
  | AuditEventRow_AuditOauthClientEvent_Fragment
  | AuditEventRow_AuditPageEvent_Fragment
  | AuditEventRow_AuditPublishEvent_Fragment
  | AuditEventRow_AuditSymbolEvent_Fragment
  | AuditEventRow_AuditTemplateEvent_Fragment
  | AuditEventRow_AuditUserEvent_Fragment
  | AuditEventRow_AuditVariantEvent_Fragment
;

export type AdminAuditEventsQueryVariables = Exact<{
  actorUserId?: InputMaybe<Scalars['String']['input']>;
  targetKind?: InputMaybe<AuditTargetKind>;
  action?: InputMaybe<AuditEventAction>;
  publishId?: InputMaybe<Scalars['UUID']['input']>;
  from?: InputMaybe<Scalars['Datetime']['input']>;
  to?: InputMaybe<Scalars['Datetime']['input']>;
  sort?: InputMaybe<AuditEventSort>;
  desc?: InputMaybe<Scalars['Boolean']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  after?: InputMaybe<Scalars['Cursor']['input']>;
}>;


export type AdminAuditEventsQuery = { __typename?: 'Query', auditEvents?: { __typename?: 'AuditEventConnection', nodes: Array<
      | (
        { __typename?: 'AuditAssetEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditAssetEvent_Fragment': AuditEventRow_AuditAssetEvent_Fragment } }
      )
      | (
        { __typename?: 'AuditAuthSettingsEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditAuthSettingsEvent_Fragment': AuditEventRow_AuditAuthSettingsEvent_Fragment } }
      )
      | (
        { __typename?: 'AuditCollectionItemEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditCollectionItemEvent_Fragment': AuditEventRow_AuditCollectionItemEvent_Fragment } }
      )
      | (
        { __typename?: 'AuditIdentityProviderEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditIdentityProviderEvent_Fragment': AuditEventRow_AuditIdentityProviderEvent_Fragment } }
      )
      | (
        { __typename?: 'AuditOauthClientEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditOauthClientEvent_Fragment': AuditEventRow_AuditOauthClientEvent_Fragment } }
      )
      | (
        { __typename?: 'AuditPageEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditPageEvent_Fragment': AuditEventRow_AuditPageEvent_Fragment } }
      )
      | (
        { __typename?: 'AuditPublishEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditPublishEvent_Fragment': AuditEventRow_AuditPublishEvent_Fragment } }
      )
      | (
        { __typename?: 'AuditSymbolEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditSymbolEvent_Fragment': AuditEventRow_AuditSymbolEvent_Fragment } }
      )
      | (
        { __typename?: 'AuditTemplateEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditTemplateEvent_Fragment': AuditEventRow_AuditTemplateEvent_Fragment } }
      )
      | (
        { __typename?: 'AuditUserEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditUserEvent_Fragment': AuditEventRow_AuditUserEvent_Fragment } }
      )
      | (
        { __typename?: 'AuditVariantEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditVariantEvent_Fragment': AuditEventRow_AuditVariantEvent_Fragment } }
      )
     | null>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null } } | null };

export type AdminAuditEventsCountQueryVariables = Exact<{
  actorUserId?: InputMaybe<Scalars['String']['input']>;
  targetKind?: InputMaybe<AuditTargetKind>;
  action?: InputMaybe<AuditEventAction>;
  from?: InputMaybe<Scalars['Datetime']['input']>;
  to?: InputMaybe<Scalars['Datetime']['input']>;
}>;


export type AdminAuditEventsCountQuery = { __typename?: 'Query', auditEventsCount?: number | null };

export type AdminActorOptionsQueryVariables = Exact<{
  query?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
}>;


export type AdminActorOptionsQuery = { __typename?: 'Query', searchActors?: { __typename?: 'UserProfileConnection', nodes: Array<{ __typename?: 'UserProfile', rowId?: string | null, name?: string | null, kind: ActorKind } | null> } | null };

export type AuditPublishDetailQueryVariables = Exact<{
  auditId: Scalars['UUID']['input'];
}>;


export type AuditPublishDetailQuery = { __typename?: 'Query', auditPublishDetail?: { __typename?: 'AuditPublishDetail', rowId: string, comment?: string | null, opCount: number, appliedCount: number, failedCount: number, skippedCount: number, affectedDocs: Array<string | null>, contributorProfiles: { __typename?: 'UserProfileConnection', nodes: Array<{ __typename?: 'UserProfile', rowId?: string | null, name?: string | null, image?: string | null, kind: ActorKind } | null> }, treeChangesDetail?: { __typename?: 'AuditTreeChanges', add: Array<{ __typename?: 'AuditTreeChange', targetId: string }>, move: Array<{ __typename?: 'AuditTreeChange', targetId: string }>, renameSlug: Array<{ __typename?: 'AuditTreeChange', targetId: string, newSlug?: string | null }>, updateMetadata: Array<{ __typename?: 'AuditTreeChange', targetId: string }>, delete: Array<{ __typename?: 'AuditTreeChange', targetId: string }> } | null, contentDiffsList: Array<{ __typename?: 'AuditContentDiff', documentId: string, variantId: string, variantName?: string | null, before?: unknown | null, after?: unknown | null, beforeMetadata?: unknown | null, afterMetadata?: unknown | null }> } | null };

export type PublicLoginOptionsQueryVariables = Exact<{ [key: string]: never; }>;


export type PublicLoginOptionsQuery = { __typename?: 'Query', loginOptions?: { __typename?: 'LoginOption', passwordSignInEnabled?: boolean | null, passkeySignInEnabled?: boolean | null } | null, publicIdentityProviders?: { __typename?: 'PublicIdentityProviderConnection', nodes: Array<{ __typename?: 'PublicIdentityProvider', providerId?: string | null, displayName?: string | null } | null> } | null };

export type AvatarUploadConfigQueryVariables = Exact<{ [key: string]: never; }>;


export type AvatarUploadConfigQuery = { __typename?: 'Query', avatarUploadConfig: { __typename?: 'AvatarUploadConfig', enabled: boolean, maxBytes: string, acceptedTypes: Array<string> } };

export type CreateAvatarUploadMutationVariables = Exact<{
  input: CreateAvatarUploadInput;
}>;


export type CreateAvatarUploadMutation = { __typename?: 'Mutation', createAvatarUpload?: { __typename?: 'CreateAvatarUploadPayload', userAssetId: string, method: string, url: string, headers: unknown } | null };

export type FinalizeAvatarUploadMutationVariables = Exact<{
  userAssetId: Scalars['UUID']['input'];
}>;


export type FinalizeAvatarUploadMutation = { __typename?: 'Mutation', finalizeAvatarUpload?: { __typename?: 'FinalizeAvatarUploadPayload', image: string } | null };

export type RemoveAvatarMutationVariables = Exact<{ [key: string]: never; }>;


export type RemoveAvatarMutation = { __typename?: 'Mutation', removeAvatar?: { __typename?: 'RemoveAvatarPayload', result?: boolean | null } | null };

type AssetTreeRow_AssetFolder_Fragment = { __typename?: 'AssetFolder', rowId: string, parentId?: string | null, slug: string, slugPath: string, orderIndex: string, sortPath: string, name: string, nodeType: AssetTreeNodeType } & { ' $fragmentName'?: 'AssetTreeRow_AssetFolder_Fragment' };

type AssetTreeRow_AssetNode_Fragment = { __typename?: 'AssetNode', assetId?: string | null, rowId: string, parentId?: string | null, slug: string, slugPath: string, orderIndex: string, sortPath: string, name: string, nodeType: AssetTreeNodeType } & { ' $fragmentName'?: 'AssetTreeRow_AssetNode_Fragment' };

export type AssetTreeRowFragment =
  | AssetTreeRow_AssetFolder_Fragment
  | AssetTreeRow_AssetNode_Fragment
;

export type FetchAssetFolderSubtreeQueryVariables = Exact<{
  rootId?: InputMaybe<Scalars['UUID']['input']>;
}>;


export type FetchAssetFolderSubtreeQuery = { __typename?: 'Query', subtree?: { __typename?: 'AssetTreeConnection', nodes: Array<
      | (
        { __typename?: 'AssetFolder' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetFolder_Fragment': AssetTreeRow_AssetFolder_Fragment } }
      )
      | (
        { __typename?: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetNode_Fragment': AssetTreeRow_AssetNode_Fragment } }
      )
     | null> } | null };

export type AddAssetNodeMutationVariables = Exact<{
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  slug?: InputMaybe<Scalars['String']['input']>;
  orderIndex?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  assetId?: InputMaybe<Scalars['UUID']['input']>;
  nodeType?: InputMaybe<AssetTreeNodeType>;
}>;


export type AddAssetNodeMutation = { __typename?: 'Mutation', created?: { __typename?: 'AddAssetNodePayload', result?:
      | (
        { __typename?: 'AssetFolder' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetFolder_Fragment': AssetTreeRow_AssetFolder_Fragment } }
      )
      | (
        { __typename?: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetNode_Fragment': AssetTreeRow_AssetNode_Fragment } }
      )
     | null } | null };

export type AddAssetFolderMutationVariables = Exact<{
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  orderIndex?: InputMaybe<Scalars['String']['input']>;
}>;


export type AddAssetFolderMutation = { __typename?: 'Mutation', created?: { __typename?: 'AddAssetNodePayload', result?:
      | (
        { __typename?: 'AssetFolder', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetFolder_Fragment': AssetTreeRow_AssetFolder_Fragment } }
      )
      | (
        { __typename?: 'AssetNode', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetNode_Fragment': AssetTreeRow_AssetNode_Fragment } }
      )
     | null } | null };

export type MoveAssetNodeMutationVariables = Exact<{
  nodeId?: InputMaybe<Scalars['UUID']['input']>;
  newParentId?: InputMaybe<Scalars['UUID']['input']>;
  newOrderIndex?: InputMaybe<Scalars['String']['input']>;
}>;


export type MoveAssetNodeMutation = { __typename?: 'Mutation', moveAssetNode?: { __typename?: 'MoveAssetNodePayload', result?:
      | (
        { __typename?: 'AssetFolder' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetFolder_Fragment': AssetTreeRow_AssetFolder_Fragment } }
      )
      | (
        { __typename?: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetNode_Fragment': AssetTreeRow_AssetNode_Fragment } }
      )
     | null } | null };

export type ReorderAssetNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
  newOrderIndex: Scalars['String']['input'];
}>;


export type ReorderAssetNodeMutation = { __typename?: 'Mutation', reorderAssetNode?: { __typename?: 'ReorderAssetNodePayload', result?:
      | { __typename?: 'AssetFolder', rowId: string, orderIndex: string, sortPath: string }
      | { __typename?: 'AssetNode', rowId: string, orderIndex: string, sortPath: string }
     | null } | null };

export type DeleteAssetNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
}>;


export type DeleteAssetNodeMutation = { __typename?: 'Mutation', deleteAssetNode?: { __typename?: 'DeleteAssetNodePayload', result?: string | null } | null };

export type RenameAssetNodeMutationVariables = Exact<{
  rowId: Scalars['UUID']['input'];
  name: Scalars['String']['input'];
}>;


export type RenameAssetNodeMutation = { __typename?: 'Mutation', renameAssetNodeName?: { __typename?: 'RenameAssetNodeNamePayload', result?:
      | (
        { __typename?: 'AssetFolder' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetFolder_Fragment': AssetTreeRow_AssetFolder_Fragment } }
      )
      | (
        { __typename?: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetNode_Fragment': AssetTreeRow_AssetNode_Fragment } }
      )
     | null } | null };

export type AssetTreeChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type AssetTreeChangedSubscription = { __typename?: 'Subscription', assetTreeChanged?: { __typename?: 'AssetTreeChangedPayload', event: string, id?: string | null, row?:
      | (
        { __typename?: 'AssetFolder' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetFolder_Fragment': AssetTreeRow_AssetFolder_Fragment } }
      )
      | (
        { __typename?: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetNode_Fragment': AssetTreeRow_AssetNode_Fragment } }
      )
     | null } | null };

type AssetGalleryAsset_FileAsset_Fragment = { __typename?: 'FileAsset', rowId: string, state: AssetState, classificationStatus: AssetClassificationStatus, category: AssetCategory, contentType: string, originalFilename: string, sizeBytes?: string | null, altText?: string | null, tags: Array<string | null>, caption?: string | null, watermark: boolean, watermarkPosition?: AssetAnchor | null, customMetadata: unknown, createdAt: string, updatedAt: string, thumbnailUrl?: string | null, previewUrl?: string | null, downloadUrl?: string | null, exif?: { __typename?: 'AssetExif', camera?: string | null, lens?: string | null, aperture?: string | null, exposure?: string | null, iso?: string | null, focalLength?: string | null, capturedAt?: string | null } | null } & { ' $fragmentName'?: 'AssetGalleryAsset_FileAsset_Fragment' };

type AssetGalleryAsset_ImageAsset_Fragment = { __typename?: 'ImageAsset', width?: number | null, height?: number | null, thumbhash?: string | null, rowId: string, state: AssetState, classificationStatus: AssetClassificationStatus, category: AssetCategory, contentType: string, originalFilename: string, sizeBytes?: string | null, altText?: string | null, tags: Array<string | null>, caption?: string | null, watermark: boolean, watermarkPosition?: AssetAnchor | null, customMetadata: unknown, createdAt: string, updatedAt: string, thumbnailUrl?: string | null, previewUrl?: string | null, downloadUrl?: string | null, exif?: { __typename?: 'AssetExif', camera?: string | null, lens?: string | null, aperture?: string | null, exposure?: string | null, iso?: string | null, focalLength?: string | null, capturedAt?: string | null } | null } & { ' $fragmentName'?: 'AssetGalleryAsset_ImageAsset_Fragment' };

type AssetGalleryAsset_VideoAsset_Fragment = { __typename?: 'VideoAsset', width?: number | null, height?: number | null, durationSeconds?: number | null, rowId: string, state: AssetState, classificationStatus: AssetClassificationStatus, category: AssetCategory, contentType: string, originalFilename: string, sizeBytes?: string | null, altText?: string | null, tags: Array<string | null>, caption?: string | null, watermark: boolean, watermarkPosition?: AssetAnchor | null, customMetadata: unknown, createdAt: string, updatedAt: string, thumbnailUrl?: string | null, previewUrl?: string | null, downloadUrl?: string | null, exif?: { __typename?: 'AssetExif', camera?: string | null, lens?: string | null, aperture?: string | null, exposure?: string | null, iso?: string | null, focalLength?: string | null, capturedAt?: string | null } | null } & { ' $fragmentName'?: 'AssetGalleryAsset_VideoAsset_Fragment' };

export type AssetGalleryAssetFragment =
  | AssetGalleryAsset_FileAsset_Fragment
  | AssetGalleryAsset_ImageAsset_Fragment
  | AssetGalleryAsset_VideoAsset_Fragment
;

export type AssetGalleryItemFragment = { __typename?: 'AssetNode', rowId: string, parentId?: string | null, slug: string, name: string, orderIndex: string, asset?:
    | (
      { __typename?: 'FileAsset' }
      & { ' $fragmentRefs'?: { 'AssetGalleryAsset_FileAsset_Fragment': AssetGalleryAsset_FileAsset_Fragment } }
    )
    | (
      { __typename?: 'ImageAsset' }
      & { ' $fragmentRefs'?: { 'AssetGalleryAsset_ImageAsset_Fragment': AssetGalleryAsset_ImageAsset_Fragment } }
    )
    | (
      { __typename?: 'VideoAsset' }
      & { ' $fragmentRefs'?: { 'AssetGalleryAsset_VideoAsset_Fragment': AssetGalleryAsset_VideoAsset_Fragment } }
    )
   | null } & { ' $fragmentName'?: 'AssetGalleryItemFragment' };

export type AssetFolderNodesQueryVariables = Exact<{
  folderId?: InputMaybe<Scalars['UUID']['input']>;
  sort?: InputMaybe<AssetGallerySort>;
  desc?: InputMaybe<Scalars['Boolean']['input']>;
  category?: InputMaybe<Array<InputMaybe<AssetCategory>> | InputMaybe<AssetCategory>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  after?: InputMaybe<Scalars['Cursor']['input']>;
}>;


export type AssetFolderNodesQuery = { __typename?: 'Query', assetFolderNodes?: { __typename?: 'AssetTreeConnection', totalCount: number, nodes: Array<
      | { __typename?: 'AssetFolder' }
      | (
        { __typename?: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetGalleryItemFragment': AssetGalleryItemFragment } }
      )
     | null>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null } } | null };

export type AssetSearchNodesQueryVariables = Exact<{
  search?: InputMaybe<Scalars['String']['input']>;
  sort?: InputMaybe<AssetGallerySort>;
  desc?: InputMaybe<Scalars['Boolean']['input']>;
  category?: InputMaybe<Array<InputMaybe<AssetCategory>> | InputMaybe<AssetCategory>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  after?: InputMaybe<Scalars['Cursor']['input']>;
}>;


export type AssetSearchNodesQuery = { __typename?: 'Query', assetSearchNodes?: { __typename?: 'AssetTreeConnection', totalCount: number, nodes: Array<
      | { __typename?: 'AssetFolder' }
      | (
        { __typename?: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetGalleryItemFragment': AssetGalleryItemFragment } }
      )
     | null>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null } } | null };

export type UpdateAssetMetadataMutationVariables = Exact<{
  assetId: Scalars['UUID']['input'];
  altText?: InputMaybe<Scalars['String']['input']>;
  tags?: InputMaybe<Array<InputMaybe<Scalars['String']['input']>> | InputMaybe<Scalars['String']['input']>>;
  customMetadata?: InputMaybe<Scalars['JSON']['input']>;
  caption?: InputMaybe<Scalars['String']['input']>;
  watermark?: InputMaybe<Scalars['Boolean']['input']>;
  watermarkPosition?: InputMaybe<AssetAnchor>;
}>;


export type UpdateAssetMetadataMutation = { __typename?: 'Mutation', updateAssetMetadata?: { __typename?: 'UpdateAssetMetadataPayload', result?:
      | (
        { __typename?: 'FileAsset' }
        & { ' $fragmentRefs'?: { 'AssetGalleryAsset_FileAsset_Fragment': AssetGalleryAsset_FileAsset_Fragment } }
      )
      | (
        { __typename?: 'ImageAsset' }
        & { ' $fragmentRefs'?: { 'AssetGalleryAsset_ImageAsset_Fragment': AssetGalleryAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename?: 'VideoAsset' }
        & { ' $fragmentRefs'?: { 'AssetGalleryAsset_VideoAsset_Fragment': AssetGalleryAsset_VideoAsset_Fragment } }
      )
     | null } | null };

type AssetUploadAsset_FileAsset_Fragment = { __typename?: 'FileAsset', rowId: string, state: AssetState, contentType: string, originalFilename: string } & { ' $fragmentName'?: 'AssetUploadAsset_FileAsset_Fragment' };

type AssetUploadAsset_ImageAsset_Fragment = { __typename?: 'ImageAsset', rowId: string, state: AssetState, contentType: string, originalFilename: string } & { ' $fragmentName'?: 'AssetUploadAsset_ImageAsset_Fragment' };

type AssetUploadAsset_VideoAsset_Fragment = { __typename?: 'VideoAsset', rowId: string, state: AssetState, contentType: string, originalFilename: string } & { ' $fragmentName'?: 'AssetUploadAsset_VideoAsset_Fragment' };

export type AssetUploadAssetFragment =
  | AssetUploadAsset_FileAsset_Fragment
  | AssetUploadAsset_ImageAsset_Fragment
  | AssetUploadAsset_VideoAsset_Fragment
;

export type AssetUploadConfigQueryVariables = Exact<{ [key: string]: never; }>;


export type AssetUploadConfigQuery = { __typename?: 'Query', assetUploadConfig: { __typename?: 'AssetUploadConfig', acceptedTypes: Array<{ __typename?: 'AcceptedAssetType', mimeType: string, maxBytes: string }> } };

export type AssetUploadPartsQueryVariables = Exact<{
  assetId: Scalars['UUID']['input'];
  uploadId: Scalars['String']['input'];
}>;


export type AssetUploadPartsQuery = { __typename?: 'Query', assetUploadParts: Array<{ __typename?: 'AssetUploadPart', partNumber: number, size: string, etag: string }> };

export type CreateAssetUploadMutationVariables = Exact<{
  input: CreateAssetUploadInput;
}>;


export type CreateAssetUploadMutation = { __typename?: 'Mutation', createAssetUpload?: { __typename?: 'CreateAssetUploadPayload', method: string, url: string, headers: unknown, expiresAt: string, asset?:
      | (
        { __typename?: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename?: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename?: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type CreateAssetMultipartUploadMutationVariables = Exact<{
  input: CreateAssetUploadInput;
}>;


export type CreateAssetMultipartUploadMutation = { __typename?: 'Mutation', createAssetMultipartUpload?: { __typename?: 'CreateAssetMultipartUploadPayload', uploadId: string, key: string, asset?:
      | (
        { __typename?: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename?: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename?: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type SignAssetPartMutationVariables = Exact<{
  assetId: Scalars['UUID']['input'];
  uploadId: Scalars['String']['input'];
  partNumber: Scalars['Int']['input'];
}>;


export type SignAssetPartMutation = { __typename?: 'Mutation', signAssetPart?: { __typename?: 'SignAssetPartPayload', url: string } | null };

export type CompleteAssetMultipartUploadMutationVariables = Exact<{
  assetId: Scalars['UUID']['input'];
  uploadId: Scalars['String']['input'];
  parts: Array<AssetUploadPartInput> | AssetUploadPartInput;
}>;


export type CompleteAssetMultipartUploadMutation = { __typename?: 'Mutation', completeAssetMultipartUpload?: { __typename?: 'CompleteAssetMultipartUploadPayload', asset?:
      | (
        { __typename?: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename?: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename?: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type AbortAssetUploadMutationVariables = Exact<{
  assetId: Scalars['UUID']['input'];
}>;


export type AbortAssetUploadMutation = { __typename?: 'Mutation', abortAssetUpload?: { __typename?: 'AbortAssetUploadPayload', asset?:
      | (
        { __typename?: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename?: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename?: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type FinalizeAssetUploadMutationVariables = Exact<{
  assetId: Scalars['UUID']['input'];
}>;


export type FinalizeAssetUploadMutation = { __typename?: 'Mutation', finalizeAssetUpload?: { __typename?: 'FinalizeAssetUploadPayload', asset?:
      | (
        { __typename?: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename?: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename?: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type RetryAssetProcessingMutationVariables = Exact<{
  assetId: Scalars['UUID']['input'];
}>;


export type RetryAssetProcessingMutation = { __typename?: 'Mutation', retryAssetProcessing?: { __typename?: 'RetryAssetProcessingPayload', asset?:
      | (
        { __typename?: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename?: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename?: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type AssetChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type AssetChangedSubscription = { __typename?: 'Subscription', assetChanged?: { __typename?: 'AssetChangedPayload', event: string, id?: string | null, asset?:
      | { __typename?: 'FileAsset', rowId: string, state: AssetState, errorReason?: AssetErrorReason | null, classificationStatus: AssetClassificationStatus }
      | { __typename?: 'ImageAsset', rowId: string, state: AssetState, errorReason?: AssetErrorReason | null, classificationStatus: AssetClassificationStatus }
      | { __typename?: 'VideoAsset', rowId: string, state: AssetState, errorReason?: AssetErrorReason | null, classificationStatus: AssetClassificationStatus }
     | null } | null };

export type CollectionItemQueryVariables = Exact<{
  rowId: Scalars['UUID']['input'];
}>;


export type CollectionItemQuery = { __typename?: 'Query', collectionItem?: (
    { __typename?: 'CollectionItem', draftData?: unknown | null, deletedAt?: string | null }
    & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
  ) | null };

export type CollectionCountsQueryVariables = Exact<{ [key: string]: never; }>;


export type CollectionCountsQuery = { __typename?: 'Query', collections?: { __typename?: 'CollectionConnection', nodes: Array<{ __typename?: 'Collection', rowId: string, name: string, itemCount?: number | null } | null> } | null };

export type CollectionTreeNodesQueryVariables = Exact<{
  collection: Scalars['String']['input'];
  first: Scalars['Int']['input'];
  after?: InputMaybe<Scalars['UUID']['input']>;
}>;


export type CollectionTreeNodesQuery = { __typename?: 'Query', collectionItemsList?: Array<{ __typename?: 'CollectionItem', rowId: string, draftTitle?: string | null, status?: DocumentStatus | null, treePath?: Array<string | null> | null } | null> | null };

export type CollectionGridItemsQueryVariables = Exact<{
  collection: Scalars['String']['input'];
  withReferences: Scalars['Boolean']['input'];
  sort?: InputMaybe<Scalars['String']['input']>;
  desc?: InputMaybe<Scalars['Boolean']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  after?: InputMaybe<Scalars['UUID']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
}>;


export type CollectionGridItemsQuery = { __typename?: 'Query', collectionItemsList?: Array<(
    { __typename?: 'CollectionItem', draftData?: unknown | null, treePath?: Array<string | null> | null, references?: { __typename?: 'ContentRefConnection', nodes: Array<
        | { __typename?: 'AssetReference', rowId: string }
        | { __typename?: 'DocumentLinkReference', rowId: string, document?: (
            { __typename?: 'Document' }
            & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
          ) | null }
        | { __typename?: 'ItemReference', rowId: string, item?: { __typename?: 'CollectionItem', rowId: string, draftTitle?: string | null, deletedAt?: string | null } | null }
        | { __typename?: 'SymbolReference', rowId: string }
       | null> } }
    & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
  ) | null> | null };

export type DeletedCollectionItemsQueryVariables = Exact<{
  collection: Scalars['String']['input'];
  first: Scalars['Int']['input'];
  after?: InputMaybe<Scalars['Cursor']['input']>;
}>;


export type DeletedCollectionItemsQuery = { __typename?: 'Query', deletedCollectionItems?: { __typename?: 'CollectionItemConnection', totalCount: number, nodes: Array<(
      { __typename?: 'CollectionItem', draftData?: unknown | null, deletedAt?: string | null, deletedByUser?: { __typename?: 'UserProfile', name?: string | null, image?: string | null, kind: ActorKind } | null }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
    ) | null>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null } } | null };

export type PurgeCollectionItemMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  revision: Scalars['Int']['input'];
}>;


export type PurgeCollectionItemMutation = { __typename?: 'Mutation', purgeCollectionItem?: { __typename?: 'PurgeCollectionItemPayload', result?: { __typename?: 'CollectionItem', rowId: string } | null } | null };

export type CollectionItemCountQueryVariables = Exact<{
  name: Scalars['String']['input'];
}>;


export type CollectionItemCountQuery = { __typename?: 'Query', collectionByName?: { __typename?: 'Collection', rowId: string, itemCount?: number | null } | null };

export type ItemReferenceOptionsQueryVariables = Exact<{
  collection: Scalars['String']['input'];
  search?: InputMaybe<Scalars['String']['input']>;
  filter?: InputMaybe<Scalars['JSON']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  tree?: Scalars['Boolean']['input'];
}>;


export type ItemReferenceOptionsQuery = { __typename?: 'Query', collectionItemsList?: Array<{ __typename?: 'CollectionItem', rowId: string, status?: DocumentStatus | null, draftTitle?: string | null, ancestorsList?: Array<{ __typename?: 'CollectionItem', rowId: string, draftTitle?: string | null } | null> | null } | null> | null };

type DocumentTreeRow_DocumentFolder_Fragment = { __typename?: 'DocumentFolder', rowId: string, parentId?: string | null, slug?: string | null, orderIndex: string, sortPath: string, name: string, nodeType: DocumentTreeNodeType, icon?: string | null } & { ' $fragmentName'?: 'DocumentTreeRow_DocumentFolder_Fragment' };

type DocumentTreeRow_PageNode_Fragment = { __typename?: 'PageNode', slugPath?: string | null, type?: string | null, documentId?: string | null, rowId: string, parentId?: string | null, slug?: string | null, orderIndex: string, sortPath: string, name: string, nodeType: DocumentTreeNodeType, icon?: string | null } & { ' $fragmentName'?: 'DocumentTreeRow_PageNode_Fragment' };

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


export type FetchSubtreeQuery = { __typename?: 'Query', subtree?: { __typename?: 'DocumentTreeConnection', nodes: Array<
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


export type AddTreeNodeMutation = { __typename?: 'Mutation', created?: { __typename?: 'AddTreeNodePayload', result?:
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

export type CreateDocumentFromTemplateMutationVariables = Exact<{
  rowId: Scalars['UUID']['input'];
  templateId: Scalars['UUID']['input'];
}>;


export type CreateDocumentFromTemplateMutation = { __typename?: 'Mutation', createDocumentFromTemplate?: { __typename?: 'CreateDocumentFromTemplatePayload', result?: { __typename?: 'CreateFromTemplateResult', documentId?: string | null, type?: string | null } | null } | null };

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
  orderIndex?: InputMaybe<Scalars['String']['input']>;
}>;


export type AddFolderMutation = { __typename?: 'Mutation', created?: { __typename?: 'AddTreeNodePayload', result?:
      | (
        { __typename?: 'DocumentFolder', rowId: string }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename?: 'PageNode', rowId: string }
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

export type UpdateTreeNodeMutationVariables = Exact<{
  rowId: Scalars['UUID']['input'];
  name: Scalars['String']['input'];
  slug?: InputMaybe<Scalars['String']['input']>;
  icon?: InputMaybe<Scalars['String']['input']>;
}>;


export type UpdateTreeNodeMutation = { __typename?: 'Mutation', updateTreeNode?: { __typename?: 'UpdateTreeNodePayload', result?:
      | (
        { __typename?: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename?: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type DuplicateTreeNodeMutationVariables = Exact<{
  rowId: Scalars['UUID']['input'];
  orderIndex: Scalars['String']['input'];
}>;


export type DuplicateTreeNodeMutation = { __typename?: 'Mutation', duplicateTreeNode?: { __typename?: 'DuplicateTreeNodePayload', result?:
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

export type DocumentVariantChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type DocumentVariantChangedSubscription = { __typename?: 'Subscription', documentVariantChanged?: { __typename?: 'DocumentVariantChangedPayload', event: string, id?: string | null, variant?: { __typename?: 'DocumentVariant', rowId: string, affectedSlugPaths?: Array<string | null> | null, affectedSymbolId?: string | null } | null } | null };

export type ContentPublishingAssetsQueryVariables = Exact<{
  assetIds: Array<Scalars['UUID']['input']> | Scalars['UUID']['input'];
}>;


export type ContentPublishingAssetsQuery = { __typename?: 'Query', variantsPublishingAssets?: { __typename?: 'DocumentVariantConnection', nodes: Array<{ __typename?: 'DocumentVariant', rowId: string, affectedSlugPaths?: Array<string | null> | null, affectedSymbolId?: string | null } | null> } | null, collectionsPublishingAssets?: { __typename?: 'CollectionConnection', nodes: Array<{ __typename?: 'Collection', name: string } | null> } | null };

export type DocumentVariantChangedForDocumentSubscriptionVariables = Exact<{
  documentId: Scalars['UUID']['input'];
}>;


export type DocumentVariantChangedForDocumentSubscription = { __typename?: 'Subscription', documentVariantChangedForDocument?: { __typename?: 'DocumentVariantChangedPayload', event: string, id?: string | null, variant?: (
      { __typename?: 'DocumentVariant' }
      & { ' $fragmentRefs'?: { 'DocumentVariantFragment': DocumentVariantFragment } }
    ) | null } | null };

export type SyncContentIndexSpecMutationVariables = Exact<{
  spec: Scalars['JSON']['input'];
}>;


export type SyncContentIndexSpecMutation = { __typename?: 'Mutation', syncContentIndexSpec?: { __typename?: 'SyncContentIndexSpecPayload', changed: number } | null };

export type FetchPreviewSnapshotQueryVariables = Exact<{
  documentId: Scalars['UUID']['input'];
  variantId?: InputMaybe<Scalars['UUID']['input']>;
  at?: InputMaybe<Scalars['Datetime']['input']>;
  publishedSymbols?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type FetchPreviewSnapshotQuery = { __typename?: 'Query', document?: { __typename?: 'Document', rowId: string, resolvedDocument?: unknown | null } | null };

type PublishOp_PublishOperationAdd_Fragment = { __typename?: 'PublishOperationAdd', rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, addedName: string, addedSlug?: string | null, addedNodeType: string, createdByUser?: { __typename?: 'UserProfile', name?: string | null, image?: string | null, kind: ActorKind } | null, documentSource?:
    | { __typename: 'DocumentFolder', name: string, slug?: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug?: string | null, slugPath?: string | null, rowId: string }
   | null, symbolSource?:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationAdd_Fragment' };

type PublishOp_PublishOperationDelete_Fragment = { __typename?: 'PublishOperationDelete', collectionName?: string | null, itemTitle?: string | null, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, createdByUser?: { __typename?: 'UserProfile', name?: string | null, image?: string | null, kind: ActorKind } | null, deletedNode?: { __typename?: 'PublishedTree', rowId: string, nodeType: DocumentTreeNodeType, name: string, slug?: string | null, slugPath?: string | null, documentId?: string | null } | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationDelete_Fragment' };

type PublishOp_PublishOperationMove_Fragment = { __typename?: 'PublishOperationMove', newParentId?: string | null, newOrderIndex: string, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, createdByUser?: { __typename?: 'UserProfile', name?: string | null, image?: string | null, kind: ActorKind } | null, documentSource?:
    | { __typename: 'DocumentFolder', name: string, slug?: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug?: string | null, slugPath?: string | null, rowId: string }
   | null, symbolSource?:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationMove_Fragment' };

type PublishOp_PublishOperationPublishContent_Fragment = { __typename?: 'PublishOperationPublishContent', collectionName?: string | null, itemTitle?: string | null, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, createdByUser?: { __typename?: 'UserProfile', name?: string | null, image?: string | null, kind: ActorKind } | null, documentSource?:
    | { __typename: 'DocumentFolder', name: string, slug?: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug?: string | null, slugPath?: string | null, rowId: string }
   | null, symbolSource?:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null, variant?: { __typename?: 'DocumentVariant', rowId: string, displayName: string, startAt?: string | null, endAt?: string | null } | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationPublishContent_Fragment' };

type PublishOp_PublishOperationRenameSlug_Fragment = { __typename?: 'PublishOperationRenameSlug', newSlug: string, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, createdByUser?: { __typename?: 'UserProfile', name?: string | null, image?: string | null, kind: ActorKind } | null, documentSource?:
    | { __typename: 'DocumentFolder', name: string, slug?: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug?: string | null, slugPath?: string | null, rowId: string }
   | null, symbolSource?:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationRenameSlug_Fragment' };

type PublishOp_PublishOperationUnpublish_Fragment = { __typename?: 'PublishOperationUnpublish', collectionName?: string | null, itemTitle?: string | null, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, createdByUser?: { __typename?: 'UserProfile', name?: string | null, image?: string | null, kind: ActorKind } | null, documentSource?:
    | { __typename: 'DocumentFolder', name: string, slug?: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug?: string | null, slugPath?: string | null, rowId: string }
   | null, symbolSource?:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null, variant?: { __typename?: 'DocumentVariant', rowId: string, displayName: string, startAt?: string | null, endAt?: string | null } | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationUnpublish_Fragment' };

type PublishOp_PublishOperationUpdateMetadata_Fragment = { __typename?: 'PublishOperationUpdateMetadata', rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason?: string | null, createdAt: string, updatedName: string, updatedType?: string | null, createdByUser?: { __typename?: 'UserProfile', name?: string | null, image?: string | null, kind: ActorKind } | null, documentSource?:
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

export type PublishSummaryFragment = { __typename?: 'Publish', rowId: string, status: PublishStatus, comment?: string | null, submittedAt?: string | null, appliedAt?: string | null, errorReason?: string | null, createdAt: string } & { ' $fragmentName'?: 'PublishSummaryFragment' };

export type DraftPublishQueryVariables = Exact<{
  first: Scalars['Int']['input'];
  after?: InputMaybe<Scalars['Cursor']['input']>;
}>;


export type DraftPublishQuery = { __typename?: 'Query', draftPublish?: (
    { __typename?: 'Publish', rowId: string, publishOperations: { __typename?: 'PublishOperationConnection', totalCount: number, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null }, nodes: Array<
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
       | null> } }
    & { ' $fragmentRefs'?: { 'PublishSummaryFragment': PublishSummaryFragment } }
  ) | null };

export type PendingVariantOpQueryVariables = Exact<{
  targetId: Scalars['UUID']['input'];
  operation: PublishOpKind;
}>;


export type PendingVariantOpQuery = { __typename?: 'Query', draftPublish?: { __typename?: 'Publish', rowId: string, publishOperations: { __typename?: 'PublishOperationConnection', nodes: Array<
        | { __typename?: 'PublishOperationAdd', rowId: string }
        | { __typename?: 'PublishOperationDelete', rowId: string }
        | { __typename?: 'PublishOperationMove', rowId: string }
        | { __typename?: 'PublishOperationPublishContent', rowId: string }
        | { __typename?: 'PublishOperationRenameSlug', rowId: string }
        | { __typename?: 'PublishOperationUnpublish', rowId: string }
        | { __typename?: 'PublishOperationUpdateMetadata', rowId: string }
       | null> } } | null };

export type SubmitPublishUiMutationVariables = Exact<{
  publishId: Scalars['UUID']['input'];
  opIds?: InputMaybe<Array<Scalars['UUID']['input']> | Scalars['UUID']['input']>;
  excludeOpIds?: InputMaybe<Array<Scalars['UUID']['input']> | Scalars['UUID']['input']>;
  comment?: InputMaybe<Scalars['String']['input']>;
}>;


export type SubmitPublishUiMutation = { __typename?: 'Mutation', submitPublish?: { __typename?: 'SubmitPublishPayload', result?: (
      { __typename?: 'Publish', rowId: string, submittedAt?: string | null }
      & { ' $fragmentRefs'?: { 'PublishSummaryFragment': PublishSummaryFragment } }
    ) | null } | null };

export type LatestSubmittedPublishQueryVariables = Exact<{ [key: string]: never; }>;


export type LatestSubmittedPublishQuery = { __typename?: 'Query', latestSubmittedPublish?: { __typename?: 'Publish', rowId: string, status: PublishStatus, errorReason?: string | null, submittedAt?: string | null } | null };

export type PublishChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type PublishChangedSubscription = { __typename?: 'Subscription', publishChanged?: { __typename?: 'PublishChangedPayload', event: string, publish?: { __typename?: 'Publish', rowId: string, status: PublishStatus, errorReason?: string | null, submittedAt?: string | null } | null } | null };

export type PublishOperationChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type PublishOperationChangedSubscription = { __typename?: 'Subscription', publishOperationChanged?: { __typename?: 'PublishOperationChangedPayload', affectsVariantOps: boolean, affectedCollection?: string | null } | null };

export type HydratePublishQueryVariables = Exact<{
  publishId: Scalars['UUID']['input'];
}>;


export type HydratePublishQuery = { __typename?: 'Query', publish?: { __typename?: 'Publish', rowId: string, affectedTargets?: { __typename?: 'PublishAffectedTarget', slugPaths?: Array<string | null> | null, subtreeSlugPaths?: Array<string | null> | null, variantIds?: Array<string | null> | null, symbolIds?: Array<string | null> | null, symbolSlugPaths?: Array<string | null> | null, collectionNames?: Array<string | null> | null, collectionItemIds?: Array<string | null> | null, bulkCollectionNames?: Array<string | null> | null } | null } | null };

export type UsageDocumentFragment = { __typename?: 'Document', rowId: string, location?: { __typename?: 'DocumentLocation', documentId: string, tree: TreeKind, nodeRowId: string, name: string, slugPath?: string | null } | null } & { ' $fragmentName'?: 'UsageDocumentFragment' };

export type UsageItemFragment = { __typename?: 'CollectionItem', rowId: string, draftTitle?: string | null, collection?: { __typename?: 'Collection', rowId: string, name: string } | null } & { ' $fragmentName'?: 'UsageItemFragment' };

type UsageReference_AssetReference_Fragment = { __typename?: 'AssetReference', rowId: string, kind: ReferenceKind, inDraft: boolean, inPublished: boolean, asset?:
    | { __typename?: 'FileAsset', rowId: string, originalFilename: string }
    | { __typename?: 'ImageAsset', rowId: string, originalFilename: string }
    | { __typename?: 'VideoAsset', rowId: string, originalFilename: string }
   | null, variant?: { __typename?: 'DocumentVariant', rowId: string, displayName: string, status: DocumentStatus, document?: (
      { __typename?: 'Document' }
      & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
    ) | null } | null, sourceItem?: (
    { __typename?: 'CollectionItem' }
    & { ' $fragmentRefs'?: { 'UsageItemFragment': UsageItemFragment } }
  ) | null } & { ' $fragmentName'?: 'UsageReference_AssetReference_Fragment' };

type UsageReference_DocumentLinkReference_Fragment = { __typename?: 'DocumentLinkReference', rowId: string, kind: ReferenceKind, inDraft: boolean, inPublished: boolean, document?: (
    { __typename?: 'Document' }
    & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
  ) | null, variant?: { __typename?: 'DocumentVariant', rowId: string, displayName: string, status: DocumentStatus, document?: (
      { __typename?: 'Document' }
      & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
    ) | null } | null, sourceItem?: (
    { __typename?: 'CollectionItem' }
    & { ' $fragmentRefs'?: { 'UsageItemFragment': UsageItemFragment } }
  ) | null } & { ' $fragmentName'?: 'UsageReference_DocumentLinkReference_Fragment' };

type UsageReference_ItemReference_Fragment = { __typename?: 'ItemReference', rowId: string, kind: ReferenceKind, inDraft: boolean, inPublished: boolean, item?: (
    { __typename?: 'CollectionItem' }
    & { ' $fragmentRefs'?: { 'UsageItemFragment': UsageItemFragment } }
  ) | null, variant?: { __typename?: 'DocumentVariant', rowId: string, displayName: string, status: DocumentStatus, document?: (
      { __typename?: 'Document' }
      & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
    ) | null } | null, sourceItem?: (
    { __typename?: 'CollectionItem' }
    & { ' $fragmentRefs'?: { 'UsageItemFragment': UsageItemFragment } }
  ) | null } & { ' $fragmentName'?: 'UsageReference_ItemReference_Fragment' };

type UsageReference_SymbolReference_Fragment = { __typename?: 'SymbolReference', rowId: string, kind: ReferenceKind, inDraft: boolean, inPublished: boolean, document?: (
    { __typename?: 'Document' }
    & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
  ) | null, variant?: { __typename?: 'DocumentVariant', rowId: string, displayName: string, status: DocumentStatus, document?: (
      { __typename?: 'Document' }
      & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
    ) | null } | null, sourceItem?: (
    { __typename?: 'CollectionItem' }
    & { ' $fragmentRefs'?: { 'UsageItemFragment': UsageItemFragment } }
  ) | null } & { ' $fragmentName'?: 'UsageReference_SymbolReference_Fragment' };

export type UsageReferenceFragment =
  | UsageReference_AssetReference_Fragment
  | UsageReference_DocumentLinkReference_Fragment
  | UsageReference_ItemReference_Fragment
  | UsageReference_SymbolReference_Fragment
;

export type NodeUsagesQueryVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
  danglingOnly: Scalars['Boolean']['input'];
  first: Scalars['Int']['input'];
  after?: InputMaybe<Scalars['Cursor']['input']>;
}>;


export type NodeUsagesQuery = { __typename?: 'Query', treeNodeUsages?: { __typename?: 'ContentRefConnection', totalCount: number, nodes: Array<
      | (
        { __typename?: 'AssetReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_AssetReference_Fragment': UsageReference_AssetReference_Fragment } }
      )
      | (
        { __typename?: 'DocumentLinkReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_DocumentLinkReference_Fragment': UsageReference_DocumentLinkReference_Fragment } }
      )
      | (
        { __typename?: 'ItemReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_ItemReference_Fragment': UsageReference_ItemReference_Fragment } }
      )
      | (
        { __typename?: 'SymbolReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_SymbolReference_Fragment': UsageReference_SymbolReference_Fragment } }
      )
     | null>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null } } | null };

export type ItemUsagesQueryVariables = Exact<{
  itemIds: Array<InputMaybe<Scalars['UUID']['input']>> | InputMaybe<Scalars['UUID']['input']>;
  first: Scalars['Int']['input'];
  after?: InputMaybe<Scalars['Cursor']['input']>;
}>;


export type ItemUsagesQuery = { __typename?: 'Query', collectionItemUsages?: { __typename?: 'ContentRefConnection', totalCount: number, nodes: Array<
      | (
        { __typename?: 'AssetReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_AssetReference_Fragment': UsageReference_AssetReference_Fragment } }
      )
      | (
        { __typename?: 'DocumentLinkReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_DocumentLinkReference_Fragment': UsageReference_DocumentLinkReference_Fragment } }
      )
      | (
        { __typename?: 'ItemReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_ItemReference_Fragment': UsageReference_ItemReference_Fragment } }
      )
      | (
        { __typename?: 'SymbolReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_SymbolReference_Fragment': UsageReference_SymbolReference_Fragment } }
      )
     | null>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null } } | null };

export type PublishReferenceWarningsQueryVariables = Exact<{
  publishId: Scalars['UUID']['input'];
  opIds?: InputMaybe<Array<InputMaybe<Scalars['UUID']['input']>> | InputMaybe<Scalars['UUID']['input']>>;
  excludeOpIds?: InputMaybe<Array<InputMaybe<Scalars['UUID']['input']>> | InputMaybe<Scalars['UUID']['input']>>;
  first: Scalars['Int']['input'];
}>;


export type PublishReferenceWarningsQuery = { __typename?: 'Query', publishReferenceWarnings?: { __typename?: 'ContentRefConnection', nodes: Array<
      | (
        { __typename?: 'AssetReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_AssetReference_Fragment': UsageReference_AssetReference_Fragment } }
      )
      | (
        { __typename?: 'DocumentLinkReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_DocumentLinkReference_Fragment': UsageReference_DocumentLinkReference_Fragment } }
      )
      | (
        { __typename?: 'ItemReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_ItemReference_Fragment': UsageReference_ItemReference_Fragment } }
      )
      | (
        { __typename?: 'SymbolReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_SymbolReference_Fragment': UsageReference_SymbolReference_Fragment } }
      )
     | null>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean } } | null };

export type AssetDeliveryQueryVariables = Exact<{
  requests: Array<AssetDeliveryRequest> | AssetDeliveryRequest;
  image?: InputMaybe<ImageDeliveryInput>;
}>;


export type AssetDeliveryQuery = { __typename?: 'Query', assetDelivery: Array<{ __typename?: 'AssetDeliveryRow', id: string, kind: AssetCategory, mimeType?: string | null, width?: number | null, height?: number | null, thumbhash?: string | null, src?: string | null, downloadUrl?: string | null, altText?: string | null, caption?: string | null, customMetadata?: unknown | null, transform?: string | null, sources: Array<{ __typename?: 'AssetDeliverySource', width: number, url: string }> }> };

export type OrphanedDocumentRowFragment = { __typename?: 'OrphanedDocument', documentId?: string | null, nodeId?: string | null, parentNodeId?: string | null, baselineVariantId?: string | null, deletedAt?: string | null, lastKnownName?: string | null, lastKnownSlugPath?: string | null, tree?: TreeKind | null, wasPublished?: boolean | null, sourceKind?: string | null, sourceOpId?: string | null, nodeType?: string | null, deletedByUser?: { __typename?: 'UserProfile', name?: string | null, image?: string | null, kind: ActorKind } | null } & { ' $fragmentName'?: 'OrphanedDocumentRowFragment' };

export type OrphanedDocumentsQueryVariables = Exact<{
  first: Scalars['Int']['input'];
  after?: InputMaybe<Scalars['Cursor']['input']>;
  trees?: InputMaybe<Array<TreeKind> | TreeKind>;
}>;


export type OrphanedDocumentsQuery = { __typename?: 'Query', orphanedDocuments?: { __typename?: 'OrphanedDocumentConnection', totalCount: number, nodes: Array<(
      { __typename?: 'OrphanedDocument' }
      & { ' $fragmentRefs'?: { 'OrphanedDocumentRowFragment': OrphanedDocumentRowFragment } }
    ) | null>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null } } | null };

export type DocumentPublishHistoryRowFragment = { __typename?: 'DocumentPublishHistory', rowId: string, variantId?: string | null, publishId?: string | null, action: PublishHistoryAction, publishedBy: string, createdAt: string, publishedByUser?: { __typename?: 'UserProfile', name?: string | null, image?: string | null, kind: ActorKind } | null, createdByUser?: { __typename?: 'UserProfile', name?: string | null, image?: string | null, kind: ActorKind } | null } & { ' $fragmentName'?: 'DocumentPublishHistoryRowFragment' };

export type DocumentPublishHistoryQueryVariables = Exact<{
  documentId: Scalars['UUID']['input'];
  first: Scalars['Int']['input'];
  after?: InputMaybe<Scalars['Cursor']['input']>;
  condition?: InputMaybe<DocumentPublishHistoryCondition>;
}>;


export type DocumentPublishHistoryQuery = { __typename?: 'Query', document?: { __typename?: 'Document', rowId: string, documentPublishHistories: { __typename?: 'DocumentPublishHistoryConnection', totalCount: number, nodes: Array<(
        { __typename?: 'DocumentPublishHistory' }
        & { ' $fragmentRefs'?: { 'DocumentPublishHistoryRowFragment': DocumentPublishHistoryRowFragment } }
      ) | null>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, endCursor?: string | null } } } | null };

export type DocumentPublishHistoryDiffQueryVariables = Exact<{
  historyId: Scalars['UUID']['input'];
}>;


export type DocumentPublishHistoryDiffQuery = { __typename?: 'Query', documentPublishHistory?: { __typename?: 'DocumentPublishHistory', rowId: string, createdAt: string, content?: unknown | null, metadata?: unknown | null, previous?: { __typename?: 'DocumentPublishHistory', rowId: string, createdAt: string, content?: unknown | null, metadata?: unknown | null } | null } | null };

export type RestoreDeletedTreeNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
  targetParentId?: InputMaybe<Scalars['UUID']['input']>;
  newSlug?: InputMaybe<Scalars['String']['input']>;
  restoreToRoot?: InputMaybe<Scalars['Boolean']['input']>;
  newName?: InputMaybe<Scalars['String']['input']>;
}>;


export type RestoreDeletedTreeNodeMutation = { __typename?: 'Mutation', restoreDeletedTreeNode?: { __typename?: 'RestoreDeletedTreeNodePayload', result?:
      | (
        { __typename?: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename?: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type RestoreDeletedSymbolNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
  targetParentId?: InputMaybe<Scalars['UUID']['input']>;
  newSlug?: InputMaybe<Scalars['String']['input']>;
  restoreToRoot?: InputMaybe<Scalars['Boolean']['input']>;
  newName?: InputMaybe<Scalars['String']['input']>;
}>;


export type RestoreDeletedSymbolNodeMutation = { __typename?: 'Mutation', restoreDeletedSymbolNode?: { __typename?: 'RestoreDeletedSymbolNodePayload', result?:
      | { __typename?: 'Symbol', rowId: string, parentId?: string | null, slug: string, slugPath: string, name: string, nodeType: SymbolTreeNodeType }
      | { __typename?: 'SymbolFolder', rowId: string, parentId?: string | null, slug: string, slugPath: string, name: string, nodeType: SymbolTreeNodeType }
     | null } | null };

export type RestoreDeletedTemplateNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
  targetParentId?: InputMaybe<Scalars['UUID']['input']>;
  newSlug?: InputMaybe<Scalars['String']['input']>;
  restoreToRoot?: InputMaybe<Scalars['Boolean']['input']>;
  newName?: InputMaybe<Scalars['String']['input']>;
}>;


export type RestoreDeletedTemplateNodeMutation = { __typename?: 'Mutation', restoreDeletedTemplateNode?: { __typename?: 'RestoreDeletedTemplateNodePayload', result?:
      | { __typename?: 'Template', rowId: string, parentId?: string | null, slug: string, slugPath: string, name: string, nodeType: TemplateTreeNodeType }
      | { __typename?: 'TemplateFolder', rowId: string, parentId?: string | null, slug: string, slugPath: string, name: string, nodeType: TemplateTreeNodeType }
     | null } | null };

export type RestoreDeletedAssetNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
  targetParentId?: InputMaybe<Scalars['UUID']['input']>;
  newSlug?: InputMaybe<Scalars['String']['input']>;
  restoreToRoot?: InputMaybe<Scalars['Boolean']['input']>;
  newName?: InputMaybe<Scalars['String']['input']>;
}>;


export type RestoreDeletedAssetNodeMutation = { __typename?: 'Mutation', restoreDeletedAssetNode?: { __typename?: 'RestoreDeletedAssetNodePayload', result?:
      | { __typename?: 'AssetFolder', rowId: string, parentId?: string | null, slug: string, slugPath: string, name: string, nodeType: AssetTreeNodeType }
      | { __typename?: 'AssetNode', rowId: string, parentId?: string | null, slug: string, slugPath: string, name: string, nodeType: AssetTreeNodeType }
     | null } | null };

export type RestoreDocumentContentMutationVariables = Exact<{
  historyId: Scalars['UUID']['input'];
  variantId?: InputMaybe<Scalars['UUID']['input']>;
}>;


export type RestoreDocumentContentMutation = { __typename?: 'Mutation', restoreDocumentContent?: { __typename?: 'RestoreDocumentContentPayload', result?: { __typename?: 'DocumentVariant', rowId: string, documentId: string } | null } | null };

export type DocumentContentRestoredSubscriptionVariables = Exact<{
  documentId: Scalars['UUID']['input'];
}>;


export type DocumentContentRestoredSubscription = { __typename?: 'Subscription', documentContentRestored?: { __typename?: 'DocumentContentRestoredPayload', event: string, id?: string | null } | null };

export type FetchedVariantFragment = { __typename?: 'DocumentVariant', rowId: string, documentId: string, displayName: string, startAt?: string | null, endAt?: string | null, publishedMetadata?: unknown | null } & { ' $fragmentName'?: 'FetchedVariantFragment' };

export type FetchPublishedPageBySlugQueryVariables = Exact<{
  slugPath: Scalars['String']['input'];
  at?: InputMaybe<Scalars['Datetime']['input']>;
}>;


export type FetchPublishedPageBySlugQuery = { __typename?: 'Query', resolvePublishedPage?: { __typename: 'PublishedTree', resolvedDocument?: unknown | null, inlinedSymbolIds: Array<string>, activeVariant?: (
      { __typename?: 'DocumentVariant' }
      & { ' $fragmentRefs'?: { 'FetchedVariantFragment': FetchedVariantFragment } }
    ) | null } | null };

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

type SymbolTreeRow_Symbol_Fragment = { __typename?: 'Symbol', documentId?: string | null, rowId: string, parentId?: string | null, slug: string, slugPath: string, orderIndex: string, sortPath: string, name: string, nodeType: SymbolTreeNodeType, icon?: string | null } & { ' $fragmentName'?: 'SymbolTreeRow_Symbol_Fragment' };

type SymbolTreeRow_SymbolFolder_Fragment = { __typename?: 'SymbolFolder', rowId: string, parentId?: string | null, slug: string, slugPath: string, orderIndex: string, sortPath: string, name: string, nodeType: SymbolTreeNodeType, icon?: string | null } & { ' $fragmentName'?: 'SymbolTreeRow_SymbolFolder_Fragment' };

export type SymbolTreeRowFragment =
  | SymbolTreeRow_Symbol_Fragment
  | SymbolTreeRow_SymbolFolder_Fragment
;

export type FetchSymbolTreeNodeQueryVariables = Exact<{
  rowId: Scalars['UUID']['input'];
}>;


export type FetchSymbolTreeNodeQuery = { __typename?: 'Query', symbolTrees?: { __typename?: 'SymbolTreeConnection', nodes: Array<
      | (
        { __typename?: 'Symbol', defaultVariant?: { __typename?: 'DocumentVariant', rowId: string } | null }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename?: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null> } | null };

export type FetchSymbolSubtreeQueryVariables = Exact<{
  rootId?: InputMaybe<Scalars['UUID']['input']>;
}>;


export type FetchSymbolSubtreeQuery = { __typename?: 'Query', subtree?: { __typename?: 'SymbolTreeConnection', nodes: Array<
      | (
        { __typename?: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename?: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null> } | null };

export type AddSymbolNodeMutationVariables = Exact<{
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  slug?: InputMaybe<Scalars['String']['input']>;
  orderIndex?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  documentId?: InputMaybe<Scalars['UUID']['input']>;
  nodeType?: InputMaybe<SymbolTreeNodeType>;
}>;


export type AddSymbolNodeMutation = { __typename?: 'Mutation', created?: { __typename?: 'AddSymbolNodePayload', result?:
      | (
        { __typename?: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename?: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type AddSymbolFolderMutationVariables = Exact<{
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  orderIndex?: InputMaybe<Scalars['String']['input']>;
}>;


export type AddSymbolFolderMutation = { __typename?: 'Mutation', created?: { __typename?: 'AddSymbolNodePayload', result?:
      | (
        { __typename?: 'Symbol', rowId: string }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename?: 'SymbolFolder', rowId: string }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type MoveSymbolNodeMutationVariables = Exact<{
  nodeId?: InputMaybe<Scalars['UUID']['input']>;
  newParentId?: InputMaybe<Scalars['UUID']['input']>;
  newOrderIndex?: InputMaybe<Scalars['String']['input']>;
}>;


export type MoveSymbolNodeMutation = { __typename?: 'Mutation', moveSymbolNode?: { __typename?: 'MoveSymbolNodePayload', result?:
      | (
        { __typename?: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename?: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type ReorderSymbolNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
  newOrderIndex: Scalars['String']['input'];
}>;


export type ReorderSymbolNodeMutation = { __typename?: 'Mutation', reorderSymbolNode?: { __typename?: 'ReorderSymbolNodePayload', result?:
      | { __typename?: 'Symbol', rowId: string, orderIndex: string, sortPath: string }
      | { __typename?: 'SymbolFolder', rowId: string, orderIndex: string, sortPath: string }
     | null } | null };

export type DeleteSymbolNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
}>;


export type DeleteSymbolNodeMutation = { __typename?: 'Mutation', deleteSymbolNode?: { __typename?: 'DeleteSymbolNodePayload', result?: string | null } | null };

export type RenameSymbolNodeMutationVariables = Exact<{
  rowId: Scalars['UUID']['input'];
  name: Scalars['String']['input'];
}>;


export type RenameSymbolNodeMutation = { __typename?: 'Mutation', renameSymbolNodeName?: { __typename?: 'RenameSymbolNodeNamePayload', result?:
      | (
        { __typename?: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename?: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type SymbolTreeChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type SymbolTreeChangedSubscription = { __typename?: 'Subscription', symbolTreeChanged?: { __typename?: 'SymbolTreeChangedPayload', event: string, id?: string | null, row?:
      | (
        { __typename?: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename?: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type CreateSymbolMutationVariables = Exact<{
  symbolId: Scalars['UUID']['input'];
  data: Scalars['Base64EncodedBinary']['input'];
  name: Scalars['String']['input'];
  slug: Scalars['String']['input'];
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  orderIndex: Scalars['String']['input'];
}>;


export type CreateSymbolMutation = { __typename?: 'Mutation', createSymbolWithDocument?: { __typename?: 'CreateSymbolWithDocumentPayload', result?:
      | (
        { __typename?: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename?: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type UpdateSymbolNodeMutationVariables = Exact<{
  rowId: Scalars['UUID']['input'];
  name: Scalars['String']['input'];
  slug?: InputMaybe<Scalars['String']['input']>;
  icon?: InputMaybe<Scalars['String']['input']>;
}>;


export type UpdateSymbolNodeMutation = { __typename?: 'Mutation', updateSymbolNode?: { __typename?: 'UpdateSymbolNodePayload', result?:
      | (
        { __typename?: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename?: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type DuplicateSymbolNodeMutationVariables = Exact<{
  rowId: Scalars['UUID']['input'];
  orderIndex: Scalars['String']['input'];
}>;


export type DuplicateSymbolNodeMutation = { __typename?: 'Mutation', duplicateSymbolNode?: { __typename?: 'DuplicateSymbolNodePayload', result?:
      | (
        { __typename?: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename?: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

type TemplateTreeRow_Template_Fragment = { __typename?: 'Template', documentId?: string | null, rowId: string, parentId?: string | null, slug: string, slugPath: string, orderIndex: string, sortPath: string, name: string, nodeType: TemplateTreeNodeType, icon?: string | null } & { ' $fragmentName'?: 'TemplateTreeRow_Template_Fragment' };

type TemplateTreeRow_TemplateFolder_Fragment = { __typename?: 'TemplateFolder', rowId: string, parentId?: string | null, slug: string, slugPath: string, orderIndex: string, sortPath: string, name: string, nodeType: TemplateTreeNodeType, icon?: string | null } & { ' $fragmentName'?: 'TemplateTreeRow_TemplateFolder_Fragment' };

export type TemplateTreeRowFragment =
  | TemplateTreeRow_Template_Fragment
  | TemplateTreeRow_TemplateFolder_Fragment
;

export type FetchTemplateTreeNodeQueryVariables = Exact<{
  rowId: Scalars['UUID']['input'];
}>;


export type FetchTemplateTreeNodeQuery = { __typename?: 'Query', templateTrees?: { __typename?: 'TemplateTreeConnection', nodes: Array<
      | (
        { __typename?: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename?: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null> } | null };

export type FetchTemplateSubtreeQueryVariables = Exact<{
  rootId?: InputMaybe<Scalars['UUID']['input']>;
}>;


export type FetchTemplateSubtreeQuery = { __typename?: 'Query', subtree?: { __typename?: 'TemplateTreeConnection', nodes: Array<
      | (
        { __typename?: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename?: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null> } | null };

export type AddTemplateNodeMutationVariables = Exact<{
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  slug?: InputMaybe<Scalars['String']['input']>;
  orderIndex?: InputMaybe<Scalars['String']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  documentId?: InputMaybe<Scalars['UUID']['input']>;
  nodeType?: InputMaybe<TemplateTreeNodeType>;
}>;


export type AddTemplateNodeMutation = { __typename?: 'Mutation', created?: { __typename?: 'AddTemplateNodePayload', result?:
      | (
        { __typename?: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename?: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type AddTemplateFolderMutationVariables = Exact<{
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  orderIndex?: InputMaybe<Scalars['String']['input']>;
}>;


export type AddTemplateFolderMutation = { __typename?: 'Mutation', created?: { __typename?: 'AddTemplateNodePayload', result?:
      | (
        { __typename?: 'Template', rowId: string }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename?: 'TemplateFolder', rowId: string }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type MoveTemplateNodeMutationVariables = Exact<{
  nodeId?: InputMaybe<Scalars['UUID']['input']>;
  newParentId?: InputMaybe<Scalars['UUID']['input']>;
  newOrderIndex?: InputMaybe<Scalars['String']['input']>;
}>;


export type MoveTemplateNodeMutation = { __typename?: 'Mutation', moveTemplateNode?: { __typename?: 'MoveTemplateNodePayload', result?:
      | (
        { __typename?: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename?: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type ReorderTemplateNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
  newOrderIndex: Scalars['String']['input'];
}>;


export type ReorderTemplateNodeMutation = { __typename?: 'Mutation', reorderTemplateNode?: { __typename?: 'ReorderTemplateNodePayload', result?:
      | { __typename?: 'Template', rowId: string, orderIndex: string, sortPath: string }
      | { __typename?: 'TemplateFolder', rowId: string, orderIndex: string, sortPath: string }
     | null } | null };

export type DeleteTemplateNodeMutationVariables = Exact<{
  nodeId: Scalars['UUID']['input'];
}>;


export type DeleteTemplateNodeMutation = { __typename?: 'Mutation', deleteTemplateNode?: { __typename?: 'DeleteTemplateNodePayload', result?: string | null } | null };

export type RenameTemplateNodeMutationVariables = Exact<{
  rowId: Scalars['UUID']['input'];
  name: Scalars['String']['input'];
}>;


export type RenameTemplateNodeMutation = { __typename?: 'Mutation', renameTemplateNodeName?: { __typename?: 'RenameTemplateNodeNamePayload', result?:
      | (
        { __typename?: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename?: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type TemplateTreeChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type TemplateTreeChangedSubscription = { __typename?: 'Subscription', templateTreeChanged?: { __typename?: 'TemplateTreeChangedPayload', event: string, id?: string | null, row?:
      | (
        { __typename?: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename?: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type CreateTemplateDocumentMutationVariables = Exact<{
  rowId: Scalars['UUID']['input'];
  data: Scalars['Base64EncodedBinary']['input'];
}>;


export type CreateTemplateDocumentMutation = { __typename?: 'Mutation', createDocumentWithContent?: { __typename?: 'CreateDocumentWithContentPayload', result?: { __typename?: 'DocumentVariant', documentId: string } | null } | null };

export type UpdateTemplateNodeMutationVariables = Exact<{
  rowId: Scalars['UUID']['input'];
  name: Scalars['String']['input'];
  slug?: InputMaybe<Scalars['String']['input']>;
  icon?: InputMaybe<Scalars['String']['input']>;
}>;


export type UpdateTemplateNodeMutation = { __typename?: 'Mutation', updateTemplateNode?: { __typename?: 'UpdateTemplateNodePayload', result?:
      | (
        { __typename?: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename?: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type DuplicateTemplateNodeMutationVariables = Exact<{
  rowId: Scalars['UUID']['input'];
  orderIndex: Scalars['String']['input'];
}>;


export type DuplicateTemplateNodeMutation = { __typename?: 'Mutation', duplicateTemplateNode?: { __typename?: 'DuplicateTemplateNodePayload', result?:
      | (
        { __typename?: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename?: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type ContentCollectionItemFragment = { __typename?: 'CollectionItem', rowId: string, revision: number, status?: DocumentStatus | null, orderIndex?: string | null, createdAt: string, updatedAt: string, publishedAt?: string | null } & { ' $fragmentName'?: 'ContentCollectionItemFragment' };

export type ContentCollectionItemReadFragment = (
  { __typename?: 'CollectionItem', liveData?: unknown | null, draftData?: unknown | null, treePath?: Array<string | null> | null, slugPath?: string | null }
  & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
) & { ' $fragmentName'?: 'ContentCollectionItemReadFragment' };

export type ContentCollectionPageItemFragment = (
  { __typename?: 'CollectionItem', liveData?: unknown | null, draftData?: unknown | null, treePath?: Array<string | null> | null, slugPath?: string | null, ancestorsList?: Array<(
    { __typename?: 'CollectionItem' }
    & { ' $fragmentRefs'?: { 'ContentCollectionItemReadFragment': ContentCollectionItemReadFragment } }
  ) | null> | null, referencedItemsList?: Array<(
    { __typename?: 'CollectionItem', ancestorsList?: Array<(
      { __typename?: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemReadFragment': ContentCollectionItemReadFragment } }
    ) | null> | null }
    & { ' $fragmentRefs'?: { 'ContentCollectionItemReadFragment': ContentCollectionItemReadFragment } }
  ) | null> | null }
  & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
) & { ' $fragmentName'?: 'ContentCollectionPageItemFragment' };

export type ContentCollectionItemDraftFragment = (
  { __typename?: 'CollectionItem', draftData?: unknown | null, treePath?: Array<string | null> | null, slugPath?: string | null }
  & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
) & { ' $fragmentName'?: 'ContentCollectionItemDraftFragment' };

export type ContentCollectionReferrerFragment = { __typename?: 'CollectionReferrer', data?: unknown | null, item: (
    { __typename?: 'CollectionItem', treePath?: Array<string | null> | null, slugPath?: string | null }
    & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
  ) } & { ' $fragmentName'?: 'ContentCollectionReferrerFragment' };

export type ContentCollectionItemsQueryVariables = Exact<{
  collection: Scalars['String']['input'];
  published: Scalars['Boolean']['input'];
  filter?: InputMaybe<Scalars['JSON']['input']>;
  sort?: InputMaybe<Scalars['String']['input']>;
  desc?: InputMaybe<Scalars['Boolean']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  after?: InputMaybe<Scalars['UUID']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  fields?: InputMaybe<Array<InputMaybe<Scalars['String']['input']>> | InputMaybe<Scalars['String']['input']>>;
  expand?: InputMaybe<Scalars['JSON']['input']>;
  withExpand?: Scalars['Boolean']['input'];
  withAncestors?: Scalars['Boolean']['input'];
  withReferencedAncestors?: Scalars['Boolean']['input'];
  referencedBy?: Array<CollectionReferrersRead> | CollectionReferrersRead;
  withReferencedBy?: Scalars['Boolean']['input'];
}>;


export type ContentCollectionItemsQuery = { __typename?: 'Query', collectionItemsList?: Array<(
    { __typename?: 'CollectionItem', referencedBy?: Array<{ __typename?: 'CollectionReferrersEntry', referrers: Array<(
        { __typename?: 'CollectionReferrer' }
        & { ' $fragmentRefs'?: { 'ContentCollectionReferrerFragment': ContentCollectionReferrerFragment } }
      )> }> }
    & { ' $fragmentRefs'?: { 'ContentCollectionPageItemFragment': ContentCollectionPageItemFragment } }
  ) | null> | null };

export type ContentCollectionItemsBatchQueryVariables = Exact<{
  queries: Array<CollectionItemsRead> | CollectionItemsRead;
  published: Scalars['Boolean']['input'];
  fields?: InputMaybe<Array<InputMaybe<Scalars['String']['input']>> | InputMaybe<Scalars['String']['input']>>;
  expand?: InputMaybe<Scalars['JSON']['input']>;
  withExpand?: Scalars['Boolean']['input'];
  withAncestors?: Scalars['Boolean']['input'];
  withReferencedAncestors?: Scalars['Boolean']['input'];
}>;


export type ContentCollectionItemsBatchQuery = { __typename?: 'Query', collectionItemsBatch: Array<{ __typename?: 'CollectionItemsBatchEntry', items: Array<(
      { __typename?: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionPageItemFragment': ContentCollectionPageItemFragment } }
    ) | null> }> };

export type ContentCollectionItemsCountQueryVariables = Exact<{
  collection: Scalars['String']['input'];
  published: Scalars['Boolean']['input'];
  filter?: InputMaybe<Scalars['JSON']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  cap?: InputMaybe<Scalars['Int']['input']>;
}>;


export type ContentCollectionItemsCountQuery = { __typename?: 'Query', collectionItemsCount?: number | null };

export type ContentCreateCollectionItemMutationVariables = Exact<{
  collection: Scalars['String']['input'];
  data: Scalars['JSON']['input'];
  orderIndex?: InputMaybe<Scalars['String']['input']>;
}>;


export type ContentCreateCollectionItemMutation = { __typename?: 'Mutation', item?: { __typename?: 'CreateCollectionItemPayload', result?: (
      { __typename?: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemDraftFragment': ContentCollectionItemDraftFragment } }
    ) | null } | null };

export type ContentUpdateCollectionItemMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  data: Scalars['JSON']['input'];
  revision: Scalars['Int']['input'];
}>;


export type ContentUpdateCollectionItemMutation = { __typename?: 'Mutation', item?: { __typename?: 'UpdateCollectionItemPayload', result?: (
      { __typename?: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemDraftFragment': ContentCollectionItemDraftFragment } }
    ) | null } | null };

export type ContentDeleteCollectionItemMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  revision: Scalars['Int']['input'];
}>;


export type ContentDeleteCollectionItemMutation = { __typename?: 'Mutation', item?: { __typename?: 'DeleteCollectionItemPayload', result?: (
      { __typename?: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemDraftFragment': ContentCollectionItemDraftFragment } }
    ) | null } | null };

export type ContentRestoreCollectionItemMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  revision: Scalars['Int']['input'];
  data?: InputMaybe<Scalars['JSON']['input']>;
  parentId?: InputMaybe<Scalars['UUID']['input']>;
  toRoot?: InputMaybe<Scalars['Boolean']['input']>;
}>;


export type ContentRestoreCollectionItemMutation = { __typename?: 'Mutation', item?: { __typename?: 'RestoreCollectionItemPayload', result?: (
      { __typename?: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemDraftFragment': ContentCollectionItemDraftFragment } }
    ) | null } | null };

export type ContentMoveCollectionItemMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
  orderIndex: Scalars['String']['input'];
}>;


export type ContentMoveCollectionItemMutation = { __typename?: 'Mutation', item?: { __typename?: 'MoveCollectionItemPayload', result?: (
      { __typename?: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemDraftFragment': ContentCollectionItemDraftFragment } }
    ) | null } | null };

export type ContentUnpublishCollectionItemMutationVariables = Exact<{
  id: Scalars['UUID']['input'];
}>;


export type ContentUnpublishCollectionItemMutation = { __typename?: 'Mutation', queueCollectionItemUnpublish?: { __typename?: 'QueueCollectionItemUnpublishPayload', result?:
      | { __typename?: 'PublishOperationAdd', rowId: string }
      | { __typename?: 'PublishOperationDelete', rowId: string }
      | { __typename?: 'PublishOperationMove', rowId: string }
      | { __typename?: 'PublishOperationPublishContent', rowId: string }
      | { __typename?: 'PublishOperationRenameSlug', rowId: string }
      | { __typename?: 'PublishOperationUnpublish', rowId: string }
      | { __typename?: 'PublishOperationUpdateMetadata', rowId: string }
     | null } | null };

export type ContentImportCollectionItemsMutationVariables = Exact<{
  collection: Scalars['String']['input'];
  items: Scalars['JSON']['input'];
}>;


export type ContentImportCollectionItemsMutation = { __typename?: 'Mutation', importCollectionItems?: { __typename?: 'ImportCollectionItemsPayload', result?: number | null } | null };

export type ContentCollectionChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type ContentCollectionChangedSubscription = { __typename?: 'Subscription', collectionChanged?: { __typename?: 'CollectionChangedPayload', itemIds?: Array<string> | null, collection?: { __typename?: 'Collection', rowId: string, name: string } | null } | null };

type AssetFieldEnrichment_FileAsset_Fragment = { __typename?: 'FileAsset', rowId: string, contentType: string, altText?: string | null, caption?: string | null, watermark: boolean, watermarkPosition?: AssetAnchor | null, customMetadata: unknown, updatedAt: string } & { ' $fragmentName'?: 'AssetFieldEnrichment_FileAsset_Fragment' };

type AssetFieldEnrichment_ImageAsset_Fragment = { __typename?: 'ImageAsset', width?: number | null, height?: number | null, thumbhash?: string | null, rowId: string, contentType: string, altText?: string | null, caption?: string | null, watermark: boolean, watermarkPosition?: AssetAnchor | null, customMetadata: unknown, updatedAt: string } & { ' $fragmentName'?: 'AssetFieldEnrichment_ImageAsset_Fragment' };

type AssetFieldEnrichment_VideoAsset_Fragment = { __typename?: 'VideoAsset', width?: number | null, height?: number | null, rowId: string, contentType: string, altText?: string | null, caption?: string | null, watermark: boolean, watermarkPosition?: AssetAnchor | null, customMetadata: unknown, updatedAt: string } & { ' $fragmentName'?: 'AssetFieldEnrichment_VideoAsset_Fragment' };

export type AssetFieldEnrichmentFragment =
  | AssetFieldEnrichment_FileAsset_Fragment
  | AssetFieldEnrichment_ImageAsset_Fragment
  | AssetFieldEnrichment_VideoAsset_Fragment
;

export type AssetFieldPreviewsQueryVariables = Exact<{
  ids: Array<Scalars['UUID']['input']> | Scalars['UUID']['input'];
}>;


export type AssetFieldPreviewsQuery = { __typename?: 'Query', assetPreviews: Array<
    | (
      { __typename?: 'FileAsset' }
      & { ' $fragmentRefs'?: { 'AssetFieldEnrichment_FileAsset_Fragment': AssetFieldEnrichment_FileAsset_Fragment } }
    )
    | (
      { __typename?: 'ImageAsset' }
      & { ' $fragmentRefs'?: { 'AssetFieldEnrichment_ImageAsset_Fragment': AssetFieldEnrichment_ImageAsset_Fragment } }
    )
    | (
      { __typename?: 'VideoAsset' }
      & { ' $fragmentRefs'?: { 'AssetFieldEnrichment_VideoAsset_Fragment': AssetFieldEnrichment_VideoAsset_Fragment } }
    )
  > };

export type AssetWatermarkConfigQueryVariables = Exact<{ [key: string]: never; }>;


export type AssetWatermarkConfigQuery = { __typename?: 'Query', assetWatermarkConfig: { __typename?: 'AssetWatermarkConfig', enabled: boolean, position: AssetAnchor, positions: Array<AssetAnchor> } };

export type AssetRecordChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type AssetRecordChangedSubscription = { __typename?: 'Subscription', assetChanged?: { __typename?: 'AssetChangedPayload', event: string, id?: string | null } | null };

export const ManagedUserRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<ManagedUserRowFragment, unknown>;
export const IdentityProviderRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"IdentityProviderRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProvider"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"providerId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"issuer"}},{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"allowedDomains"}},{"kind":"Field","name":{"kind":"Name","value":"roleMapping"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"hasClientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"pkce"}},{"kind":"Field","name":{"kind":"Name","value":"callbackUrl"}}]}}]} as unknown as DocumentNode<IdentityProviderRowFragment, unknown>;
export const OauthClientRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OauthClientRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedOauthClient"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"disabled"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"hasSecret"}},{"kind":"Field","name":{"kind":"Name","value":"redirectUris"}},{"kind":"Field","name":{"kind":"Name","value":"applicationType"}},{"kind":"Field","name":{"kind":"Name","value":"skipConsent"}},{"kind":"Field","name":{"kind":"Name","value":"tokenEndpointAuthMethod"}},{"kind":"Field","name":{"kind":"Name","value":"jwks"}},{"kind":"Field","name":{"kind":"Name","value":"jwksUri"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"owner"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<OauthClientRowFragment, unknown>;
export const AuthSettingsRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthSettingsRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthSetting"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"passwordSignInEnabled"}},{"kind":"Field","name":{"kind":"Name","value":"passwordSignInBlockers"}},{"kind":"Field","name":{"kind":"Name","value":"secondFactorRequired"}},{"kind":"Field","name":{"kind":"Name","value":"canRequireSecondFactor"}},{"kind":"Field","name":{"kind":"Name","value":"passkeySignInEnabled"}}]}}]} as unknown as DocumentNode<AuthSettingsRowFragment, unknown>;
export const AuditEventRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuditEventRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"occurredAt"}},{"kind":"Field","name":{"kind":"Name","value":"targetKind"}},{"kind":"Field","name":{"kind":"Name","value":"action"}},{"kind":"Field","name":{"kind":"Name","value":"auditAction"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"auditId"}},{"kind":"Field","name":{"kind":"Name","value":"summary"}},{"kind":"Field","name":{"kind":"Name","value":"actor"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"viaClientId"}},{"kind":"Field","name":{"kind":"Name","value":"viaClient"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditPageEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"publishId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditSymbolEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"publishId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditCollectionItemEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditVariantEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditTemplateEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditAssetEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditPublishEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditUserEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetUserId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditOauthClientEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetClientId"}},{"kind":"Field","name":{"kind":"Name","value":"targetUserId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditIdentityProviderEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetProviderId"}}]}}]}}]} as unknown as DocumentNode<AuditEventRowFragment, unknown>;
export const AssetTreeRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<AssetTreeRowFragment, unknown>;
export const AssetGalleryAssetFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"category"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"tags"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"exif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"camera"}},{"kind":"Field","name":{"kind":"Name","value":"lens"}},{"kind":"Field","name":{"kind":"Name","value":"aperture"}},{"kind":"Field","name":{"kind":"Name","value":"exposure"}},{"kind":"Field","name":{"kind":"Name","value":"iso"}},{"kind":"Field","name":{"kind":"Name","value":"focalLength"}},{"kind":"Field","name":{"kind":"Name","value":"capturedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"durationSeconds"}}]}}]}}]} as unknown as DocumentNode<AssetGalleryAssetFragment, unknown>;
export const AssetGalleryItemFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryAsset"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"category"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"tags"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"exif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"camera"}},{"kind":"Field","name":{"kind":"Name","value":"lens"}},{"kind":"Field","name":{"kind":"Name","value":"aperture"}},{"kind":"Field","name":{"kind":"Name","value":"exposure"}},{"kind":"Field","name":{"kind":"Name","value":"iso"}},{"kind":"Field","name":{"kind":"Name","value":"focalLength"}},{"kind":"Field","name":{"kind":"Name","value":"capturedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"durationSeconds"}}]}}]}}]} as unknown as DocumentNode<AssetGalleryItemFragment, unknown>;
export const AssetUploadAssetFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<AssetUploadAssetFragment, unknown>;
export const DocumentTreeRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<DocumentTreeRowFragment, unknown>;
export const WorkspaceBreadcrumbDocumentFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"WorkspaceBreadcrumbDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<WorkspaceBreadcrumbDocumentFragment, unknown>;
export const DocumentVariantFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<DocumentVariantFragment, unknown>;
export const PublishOpFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishOp"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationAdd"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"addedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"addedSlug"},"name":{"kind":"Name","value":"slug"}},{"kind":"Field","alias":{"kind":"Name","value":"addedNodeType"},"name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationMove"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newParentId"}},{"kind":"Field","name":{"kind":"Name","value":"newOrderIndex"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationRenameSlug"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newSlug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUpdateMetadata"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"updatedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"updatedType"},"name":{"kind":"Name","value":"type"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationDelete"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}},{"kind":"Field","name":{"kind":"Name","value":"itemTitle"}},{"kind":"Field","name":{"kind":"Name","value":"deletedNode"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationPublishContent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}},{"kind":"Field","name":{"kind":"Name","value":"itemTitle"}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUnpublish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}},{"kind":"Field","name":{"kind":"Name","value":"itemTitle"}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}}]}}]} as unknown as DocumentNode<PublishOpFragment, unknown>;
export const PublishSummaryFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishSummary"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Publish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"appliedAt"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<PublishSummaryFragment, unknown>;
export const UsageDocumentFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Document"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"location"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"nodeRowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}}]} as unknown as DocumentNode<UsageDocumentFragment, unknown>;
export const UsageItemFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"collection"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<UsageItemFragment, unknown>;
export const UsageReferenceFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageReference"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ContentRef"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"inDraft"}},{"kind":"Field","name":{"kind":"Name","value":"inPublished"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"sourceItem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentLinkReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ItemReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Document"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"location"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"nodeRowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"collection"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<UsageReferenceFragment, unknown>;
export const OrphanedDocumentRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OrphanedDocumentRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"OrphanedDocument"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"parentNodeId"}},{"kind":"Field","name":{"kind":"Name","value":"baselineVariantId"}},{"kind":"Field","name":{"kind":"Name","value":"deletedAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastKnownName"}},{"kind":"Field","name":{"kind":"Name","value":"lastKnownSlugPath"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"wasPublished"}},{"kind":"Field","name":{"kind":"Name","value":"sourceKind"}},{"kind":"Field","name":{"kind":"Name","value":"sourceOpId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"deletedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<OrphanedDocumentRowFragment, unknown>;
export const DocumentPublishHistoryRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentPublishHistoryRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentPublishHistory"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}},{"kind":"Field","name":{"kind":"Name","value":"publishId"}},{"kind":"Field","name":{"kind":"Name","value":"action"}},{"kind":"Field","name":{"kind":"Name","value":"publishedBy"}},{"kind":"Field","name":{"kind":"Name","value":"publishedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<DocumentPublishHistoryRowFragment, unknown>;
export const FetchedVariantFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedMetadata"}}]}}]} as unknown as DocumentNode<FetchedVariantFragment, unknown>;
export const SymbolTreeRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<SymbolTreeRowFragment, unknown>;
export const TemplateTreeRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<TemplateTreeRowFragment, unknown>;
export const ContentCollectionItemFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}}]} as unknown as DocumentNode<ContentCollectionItemFragment, unknown>;
export const ContentCollectionItemReadFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemRead"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}}]} as unknown as DocumentNode<ContentCollectionItemReadFragment, unknown>;
export const ContentCollectionPageItemFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionPageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withAncestors"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}}]}},{"kind":"Field","name":{"kind":"Name","value":"referencedItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pExpand"},"value":{"kind":"Variable","name":{"kind":"Name","value":"expand"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withExpand"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedAncestors"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemRead"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}}]} as unknown as DocumentNode<ContentCollectionPageItemFragment, unknown>;
export const ContentCollectionItemDraftFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}}]} as unknown as DocumentNode<ContentCollectionItemDraftFragment, unknown>;
export const ContentCollectionReferrerFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionReferrer"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionReferrer"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}},{"kind":"Field","name":{"kind":"Name","value":"data"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}}]} as unknown as DocumentNode<ContentCollectionReferrerFragment, unknown>;
export const AssetFieldEnrichmentFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetFieldEnrichment"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}}]}}]} as unknown as DocumentNode<AssetFieldEnrichmentFragment, unknown>;
export const AdminUsersDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminUsers"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"query"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"role"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UserRole"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"status"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUserStatus"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUserSort"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desc"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"searchManagedUsers"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pQuery"},"value":{"kind":"Variable","name":{"kind":"Name","value":"query"}}},{"kind":"Argument","name":{"kind":"Name","value":"pRole"},"value":{"kind":"Variable","name":{"kind":"Name","value":"role"}}},{"kind":"Argument","name":{"kind":"Name","value":"pStatus"},"value":{"kind":"Variable","name":{"kind":"Name","value":"status"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDesc"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desc"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ManagedUserRow"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<AdminUsersQuery, AdminUsersQueryVariables>;
export const InviteUserDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"InviteUser"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"InvitationInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"inviteUser"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ManagedUserRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<InviteUserMutation, InviteUserMutationVariables>;
export const ResendInviteDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ResendInvite"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resendInvite"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"userId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ManagedUserRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<ResendInviteMutation, ResendInviteMutationVariables>;
export const RevokeInviteDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RevokeInvite"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"revokeInvite"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<RevokeInviteMutation, RevokeInviteMutationVariables>;
export const SetUserRoleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SetUserRole"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"role"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UserRole"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setUserRole"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRole"},"value":{"kind":"Variable","name":{"kind":"Name","value":"role"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ManagedUserRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<SetUserRoleMutation, SetUserRoleMutationVariables>;
export const BanUserDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"BanUser"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"reason"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"expiresAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"banUser"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pReason"},"value":{"kind":"Variable","name":{"kind":"Name","value":"reason"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pExpiresAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"expiresAt"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ManagedUserRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<BanUserMutation, BanUserMutationVariables>;
export const UnbanUserDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UnbanUser"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"unbanUser"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ManagedUserRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<UnbanUserMutation, UnbanUserMutationVariables>;
export const RevokeUserSessionsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RevokeUserSessions"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"revokeUserSessions"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<RevokeUserSessionsMutation, RevokeUserSessionsMutationVariables>;
export const DeleteUserDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteUser"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteUser"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteUserMutation, DeleteUserMutationVariables>;
export const AdminIdentityProvidersDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminIdentityProviders"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"identityProviders"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"ListValue","values":[{"kind":"EnumValue","value":"DISPLAY_NAME_ASC"}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"IdentityProviderRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"IdentityProviderRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProvider"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"providerId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"issuer"}},{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"allowedDomains"}},{"kind":"Field","name":{"kind":"Name","value":"roleMapping"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"hasClientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"pkce"}},{"kind":"Field","name":{"kind":"Name","value":"callbackUrl"}}]}}]} as unknown as DocumentNode<AdminIdentityProvidersQuery, AdminIdentityProvidersQueryVariables>;
export const CreateIdentityProviderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateIdentityProvider"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProviderConfigInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createIdentityProvider"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"identityProvider"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"IdentityProviderRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"IdentityProviderRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProvider"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"providerId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"issuer"}},{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"allowedDomains"}},{"kind":"Field","name":{"kind":"Name","value":"roleMapping"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"hasClientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"pkce"}},{"kind":"Field","name":{"kind":"Name","value":"callbackUrl"}}]}}]} as unknown as DocumentNode<CreateIdentityProviderMutation, CreateIdentityProviderMutationVariables>;
export const UpdateIdentityProviderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateIdentityProvider"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProviderConfigInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateIdentityProvider"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"id"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"identityProvider"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"IdentityProviderRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"IdentityProviderRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProvider"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"providerId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"issuer"}},{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"allowedDomains"}},{"kind":"Field","name":{"kind":"Name","value":"roleMapping"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"hasClientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"pkce"}},{"kind":"Field","name":{"kind":"Name","value":"callbackUrl"}}]}}]} as unknown as DocumentNode<UpdateIdentityProviderMutation, UpdateIdentityProviderMutationVariables>;
export const SetIdentityProviderEnabledDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SetIdentityProviderEnabled"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"enabled"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setIdentityProviderEnabled"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pEnabled"},"value":{"kind":"Variable","name":{"kind":"Name","value":"enabled"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"IdentityProviderRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"IdentityProviderRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProvider"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"providerId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"issuer"}},{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"allowedDomains"}},{"kind":"Field","name":{"kind":"Name","value":"roleMapping"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"hasClientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"pkce"}},{"kind":"Field","name":{"kind":"Name","value":"callbackUrl"}}]}}]} as unknown as DocumentNode<SetIdentityProviderEnabledMutation, SetIdentityProviderEnabledMutationVariables>;
export const DeleteIdentityProviderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteIdentityProvider"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteIdentityProvider"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteIdentityProviderMutation, DeleteIdentityProviderMutationVariables>;
export const AdminOauthClientsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminOauthClients"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"managedOauthClients"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"ListValue","values":[{"kind":"EnumValue","value":"CREATED_AT_DESC"}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OauthClientRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OauthClientRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedOauthClient"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"disabled"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"hasSecret"}},{"kind":"Field","name":{"kind":"Name","value":"redirectUris"}},{"kind":"Field","name":{"kind":"Name","value":"applicationType"}},{"kind":"Field","name":{"kind":"Name","value":"skipConsent"}},{"kind":"Field","name":{"kind":"Name","value":"tokenEndpointAuthMethod"}},{"kind":"Field","name":{"kind":"Name","value":"jwks"}},{"kind":"Field","name":{"kind":"Name","value":"jwksUri"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"owner"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<AdminOauthClientsQuery, AdminOauthClientsQueryVariables>;
export const CreateOauthClientDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateOauthClient"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"OauthClientInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createOauthClient"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"client"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"OauthClientRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OauthClientRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedOauthClient"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"disabled"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"hasSecret"}},{"kind":"Field","name":{"kind":"Name","value":"redirectUris"}},{"kind":"Field","name":{"kind":"Name","value":"applicationType"}},{"kind":"Field","name":{"kind":"Name","value":"skipConsent"}},{"kind":"Field","name":{"kind":"Name","value":"tokenEndpointAuthMethod"}},{"kind":"Field","name":{"kind":"Name","value":"jwks"}},{"kind":"Field","name":{"kind":"Name","value":"jwksUri"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"owner"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<CreateOauthClientMutation, CreateOauthClientMutationVariables>;
export const UpdateOauthClientDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateOauthClient"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"OauthClientUpdateInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateOauthClient"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"clientId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}}},{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"client"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OauthClientRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OauthClientRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedOauthClient"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"disabled"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"hasSecret"}},{"kind":"Field","name":{"kind":"Name","value":"redirectUris"}},{"kind":"Field","name":{"kind":"Name","value":"applicationType"}},{"kind":"Field","name":{"kind":"Name","value":"skipConsent"}},{"kind":"Field","name":{"kind":"Name","value":"tokenEndpointAuthMethod"}},{"kind":"Field","name":{"kind":"Name","value":"jwks"}},{"kind":"Field","name":{"kind":"Name","value":"jwksUri"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"owner"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<UpdateOauthClientMutation, UpdateOauthClientMutationVariables>;
export const RotateClientSecretDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RotateClientSecret"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rotateClientSecret"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"clientId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"client"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OauthClientRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OauthClientRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedOauthClient"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"disabled"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"hasSecret"}},{"kind":"Field","name":{"kind":"Name","value":"redirectUris"}},{"kind":"Field","name":{"kind":"Name","value":"applicationType"}},{"kind":"Field","name":{"kind":"Name","value":"skipConsent"}},{"kind":"Field","name":{"kind":"Name","value":"tokenEndpointAuthMethod"}},{"kind":"Field","name":{"kind":"Name","value":"jwks"}},{"kind":"Field","name":{"kind":"Name","value":"jwksUri"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"owner"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<RotateClientSecretMutation, RotateClientSecretMutationVariables>;
export const SetOauthClientDisabledDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SetOauthClientDisabled"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"disabled"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setOauthClientDisabled"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pClientId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDisabled"},"value":{"kind":"Variable","name":{"kind":"Name","value":"disabled"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OauthClientRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OauthClientRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedOauthClient"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"disabled"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"hasSecret"}},{"kind":"Field","name":{"kind":"Name","value":"redirectUris"}},{"kind":"Field","name":{"kind":"Name","value":"applicationType"}},{"kind":"Field","name":{"kind":"Name","value":"skipConsent"}},{"kind":"Field","name":{"kind":"Name","value":"tokenEndpointAuthMethod"}},{"kind":"Field","name":{"kind":"Name","value":"jwks"}},{"kind":"Field","name":{"kind":"Name","value":"jwksUri"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"owner"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<SetOauthClientDisabledMutation, SetOauthClientDisabledMutationVariables>;
export const DeleteOauthClientDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteOauthClient"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteOauthClient"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pClientId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteOauthClientMutation, DeleteOauthClientMutationVariables>;
export const AdminAuthSettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminAuthSettings"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"currentAuthSettings"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthSettingsRow"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthSettingsRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthSetting"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"passwordSignInEnabled"}},{"kind":"Field","name":{"kind":"Name","value":"passwordSignInBlockers"}},{"kind":"Field","name":{"kind":"Name","value":"secondFactorRequired"}},{"kind":"Field","name":{"kind":"Name","value":"canRequireSecondFactor"}},{"kind":"Field","name":{"kind":"Name","value":"passkeySignInEnabled"}}]}}]} as unknown as DocumentNode<AdminAuthSettingsQuery, AdminAuthSettingsQueryVariables>;
export const UpdateAuthSettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateAuthSettings"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"passwordSignIn"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"secondFactor"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"passkeySignIn"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateAuthSettings"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pPasswordSignInEnabled"},"value":{"kind":"Variable","name":{"kind":"Name","value":"passwordSignIn"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSecondFactorRequired"},"value":{"kind":"Variable","name":{"kind":"Name","value":"secondFactor"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pPasskeySignInEnabled"},"value":{"kind":"Variable","name":{"kind":"Name","value":"passkeySignIn"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthSettingsRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthSettingsRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthSetting"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"passwordSignInEnabled"}},{"kind":"Field","name":{"kind":"Name","value":"passwordSignInBlockers"}},{"kind":"Field","name":{"kind":"Name","value":"secondFactorRequired"}},{"kind":"Field","name":{"kind":"Name","value":"canRequireSecondFactor"}},{"kind":"Field","name":{"kind":"Name","value":"passkeySignInEnabled"}}]}}]} as unknown as DocumentNode<UpdateAuthSettingsMutation, UpdateAuthSettingsMutationVariables>;
export const AdminAuditEventsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminAuditEvents"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"actorUserId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetKind"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AuditTargetKind"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"action"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AuditEventAction"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"from"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"to"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AuditEventSort"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desc"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"auditEvents"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pActorUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"actorUserId"}}},{"kind":"Argument","name":{"kind":"Name","value":"pTargetKind"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetKind"}}},{"kind":"Argument","name":{"kind":"Name","value":"pAction"},"value":{"kind":"Variable","name":{"kind":"Name","value":"action"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublishId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFrom"},"value":{"kind":"Variable","name":{"kind":"Name","value":"from"}}},{"kind":"Argument","name":{"kind":"Name","value":"pTo"},"value":{"kind":"Variable","name":{"kind":"Name","value":"to"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDesc"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desc"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuditEventRow"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuditEventRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"occurredAt"}},{"kind":"Field","name":{"kind":"Name","value":"targetKind"}},{"kind":"Field","name":{"kind":"Name","value":"action"}},{"kind":"Field","name":{"kind":"Name","value":"auditAction"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"auditId"}},{"kind":"Field","name":{"kind":"Name","value":"summary"}},{"kind":"Field","name":{"kind":"Name","value":"actor"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"viaClientId"}},{"kind":"Field","name":{"kind":"Name","value":"viaClient"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditPageEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"publishId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditSymbolEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"publishId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditCollectionItemEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditVariantEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditTemplateEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditAssetEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditPublishEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditUserEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetUserId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditOauthClientEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetClientId"}},{"kind":"Field","name":{"kind":"Name","value":"targetUserId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditIdentityProviderEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetProviderId"}}]}}]}}]} as unknown as DocumentNode<AdminAuditEventsQuery, AdminAuditEventsQueryVariables>;
export const AdminAuditEventsCountDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminAuditEventsCount"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"actorUserId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetKind"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AuditTargetKind"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"action"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AuditEventAction"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"from"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"to"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"auditEventsCount"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pActorUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"actorUserId"}}},{"kind":"Argument","name":{"kind":"Name","value":"pTargetKind"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetKind"}}},{"kind":"Argument","name":{"kind":"Name","value":"pAction"},"value":{"kind":"Variable","name":{"kind":"Name","value":"action"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFrom"},"value":{"kind":"Variable","name":{"kind":"Name","value":"from"}}},{"kind":"Argument","name":{"kind":"Name","value":"pTo"},"value":{"kind":"Variable","name":{"kind":"Name","value":"to"}}}]}]}}]} as unknown as DocumentNode<AdminAuditEventsCountQuery, AdminAuditEventsCountQueryVariables>;
export const AdminActorOptionsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminActorOptions"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"query"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"searchActors"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pQuery"},"value":{"kind":"Variable","name":{"kind":"Name","value":"query"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]}}]} as unknown as DocumentNode<AdminActorOptionsQuery, AdminActorOptionsQueryVariables>;
export const AuditPublishDetailDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AuditPublishDetail"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"auditId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"auditPublishDetail"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"auditId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"auditId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"opCount"}},{"kind":"Field","name":{"kind":"Name","value":"appliedCount"}},{"kind":"Field","name":{"kind":"Name","value":"failedCount"}},{"kind":"Field","name":{"kind":"Name","value":"skippedCount"}},{"kind":"Field","name":{"kind":"Name","value":"affectedDocs"}},{"kind":"Field","name":{"kind":"Name","value":"contributorProfiles"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"treeChangesDetail"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"add"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"move"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"renameSlug"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"newSlug"}}]}},{"kind":"Field","name":{"kind":"Name","value":"updateMetadata"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"delete"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetId"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"contentDiffsList"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}},{"kind":"Field","name":{"kind":"Name","value":"variantName"}},{"kind":"Field","name":{"kind":"Name","value":"before"}},{"kind":"Field","name":{"kind":"Name","value":"after"}},{"kind":"Field","name":{"kind":"Name","value":"beforeMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"afterMetadata"}}]}}]}}]}}]} as unknown as DocumentNode<AuditPublishDetailQuery, AuditPublishDetailQueryVariables>;
export const PublicLoginOptionsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"PublicLoginOptions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"loginOptions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"passwordSignInEnabled"}},{"kind":"Field","name":{"kind":"Name","value":"passkeySignInEnabled"}}]}},{"kind":"Field","name":{"kind":"Name","value":"publicIdentityProviders"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"providerId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}}]}}]}}]}}]} as unknown as DocumentNode<PublicLoginOptionsQuery, PublicLoginOptionsQueryVariables>;
export const AvatarUploadConfigDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AvatarUploadConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"avatarUploadConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"maxBytes"}},{"kind":"Field","name":{"kind":"Name","value":"acceptedTypes"}}]}}]}}]} as unknown as DocumentNode<AvatarUploadConfigQuery, AvatarUploadConfigQueryVariables>;
export const CreateAvatarUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateAvatarUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateAvatarUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createAvatarUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userAssetId"}},{"kind":"Field","name":{"kind":"Name","value":"method"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"headers"}}]}}]}}]} as unknown as DocumentNode<CreateAvatarUploadMutation, CreateAvatarUploadMutationVariables>;
export const FinalizeAvatarUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"FinalizeAvatarUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userAssetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"finalizeAvatarUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"userAssetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userAssetId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"image"}}]}}]}}]} as unknown as DocumentNode<FinalizeAvatarUploadMutation, FinalizeAvatarUploadMutationVariables>;
export const RemoveAvatarDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RemoveAvatar"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"removeAvatar"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<RemoveAvatarMutation, RemoveAvatarMutationVariables>;
export const FetchAssetFolderSubtreeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchAssetFolderSubtree"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"subtree"},"name":{"kind":"Name","value":"assetFolderSubtree"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pRootId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<FetchAssetFolderSubtreeQuery, FetchAssetFolderSubtreeQueryVariables>;
export const AddAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTreeNodeType"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pAssetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<AddAssetNodeMutation, AddAssetNodeMutationVariables>;
export const AddAssetFolderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddAssetFolder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"EnumValue","value":"folder"}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<AddAssetFolderMutation, AddAssetFolderMutationVariables>;
export const MoveAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"MoveAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"moveAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<MoveAssetNodeMutation, MoveAssetNodeMutationVariables>;
export const ReorderAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ReorderAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reorderAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}}]}}]}}]}}]} as unknown as DocumentNode<ReorderAssetNodeMutation, ReorderAssetNodeMutationVariables>;
export const DeleteAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteAssetNodeMutation, DeleteAssetNodeMutationVariables>;
export const RenameAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RenameAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"renameAssetNodeName"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<RenameAssetNodeMutation, RenameAssetNodeMutationVariables>;
export const AssetTreeChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"AssetTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"row"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<AssetTreeChangedSubscription, AssetTreeChangedSubscriptionVariables>;
export const AssetFolderNodesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetFolderNodes"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"folderId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetGallerySort"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desc"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"category"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetCategory"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetFolderNodes"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"folderId"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDesc"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desc"}}},{"kind":"Argument","name":{"kind":"Name","value":"pCategory"},"value":{"kind":"Variable","name":{"kind":"Name","value":"category"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryItem"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"category"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"tags"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"exif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"camera"}},{"kind":"Field","name":{"kind":"Name","value":"lens"}},{"kind":"Field","name":{"kind":"Name","value":"aperture"}},{"kind":"Field","name":{"kind":"Name","value":"exposure"}},{"kind":"Field","name":{"kind":"Name","value":"iso"}},{"kind":"Field","name":{"kind":"Name","value":"focalLength"}},{"kind":"Field","name":{"kind":"Name","value":"capturedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"durationSeconds"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryAsset"}}]}}]}}]} as unknown as DocumentNode<AssetFolderNodesQuery, AssetFolderNodesQueryVariables>;
export const AssetSearchNodesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetSearchNodes"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"search"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetGallerySort"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desc"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"category"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetCategory"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetSearchNodes"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pSearch"},"value":{"kind":"Variable","name":{"kind":"Name","value":"search"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDesc"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desc"}}},{"kind":"Argument","name":{"kind":"Name","value":"pCategory"},"value":{"kind":"Variable","name":{"kind":"Name","value":"category"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryItem"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"category"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"tags"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"exif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"camera"}},{"kind":"Field","name":{"kind":"Name","value":"lens"}},{"kind":"Field","name":{"kind":"Name","value":"aperture"}},{"kind":"Field","name":{"kind":"Name","value":"exposure"}},{"kind":"Field","name":{"kind":"Name","value":"iso"}},{"kind":"Field","name":{"kind":"Name","value":"focalLength"}},{"kind":"Field","name":{"kind":"Name","value":"capturedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"durationSeconds"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryAsset"}}]}}]}}]} as unknown as DocumentNode<AssetSearchNodesQuery, AssetSearchNodesQueryVariables>;
export const UpdateAssetMetadataDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateAssetMetadata"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"altText"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"tags"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"customMetadata"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"caption"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"watermark"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"watermarkPosition"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetAnchor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateAssetMetadata"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pAssetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pAltText"},"value":{"kind":"Variable","name":{"kind":"Name","value":"altText"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pTags"},"value":{"kind":"Variable","name":{"kind":"Name","value":"tags"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pCustomMetadata"},"value":{"kind":"Variable","name":{"kind":"Name","value":"customMetadata"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pCaption"},"value":{"kind":"Variable","name":{"kind":"Name","value":"caption"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pWatermark"},"value":{"kind":"Variable","name":{"kind":"Name","value":"watermark"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pWatermarkPosition"},"value":{"kind":"Variable","name":{"kind":"Name","value":"watermarkPosition"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryAsset"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"category"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"tags"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"exif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"camera"}},{"kind":"Field","name":{"kind":"Name","value":"lens"}},{"kind":"Field","name":{"kind":"Name","value":"aperture"}},{"kind":"Field","name":{"kind":"Name","value":"exposure"}},{"kind":"Field","name":{"kind":"Name","value":"iso"}},{"kind":"Field","name":{"kind":"Name","value":"focalLength"}},{"kind":"Field","name":{"kind":"Name","value":"capturedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"durationSeconds"}}]}}]}}]} as unknown as DocumentNode<UpdateAssetMetadataMutation, UpdateAssetMetadataMutationVariables>;
export const AssetUploadConfigDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetUploadConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetUploadConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"acceptedTypes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"mimeType"}},{"kind":"Field","name":{"kind":"Name","value":"maxBytes"}}]}}]}}]}}]} as unknown as DocumentNode<AssetUploadConfigQuery, AssetUploadConfigQueryVariables>;
export const AssetUploadPartsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetUploadParts"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetUploadParts"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"assetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}},{"kind":"Argument","name":{"kind":"Name","value":"uploadId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"partNumber"}},{"kind":"Field","name":{"kind":"Name","value":"size"}},{"kind":"Field","name":{"kind":"Name","value":"etag"}}]}}]}}]} as unknown as DocumentNode<AssetUploadPartsQuery, AssetUploadPartsQueryVariables>;
export const CreateAssetUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateAssetUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateAssetUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createAssetUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}},{"kind":"Field","name":{"kind":"Name","value":"method"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"headers"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<CreateAssetUploadMutation, CreateAssetUploadMutationVariables>;
export const CreateAssetMultipartUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateAssetMultipartUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateAssetUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createAssetMultipartUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}},{"kind":"Field","name":{"kind":"Name","value":"uploadId"}},{"kind":"Field","name":{"kind":"Name","value":"key"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<CreateAssetMultipartUploadMutation, CreateAssetMultipartUploadMutationVariables>;
export const SignAssetPartDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignAssetPart"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"partNumber"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signAssetPart"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"assetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}},{"kind":"Argument","name":{"kind":"Name","value":"uploadId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}}},{"kind":"Argument","name":{"kind":"Name","value":"partNumber"},"value":{"kind":"Variable","name":{"kind":"Name","value":"partNumber"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]} as unknown as DocumentNode<SignAssetPartMutation, SignAssetPartMutationVariables>;
export const CompleteAssetMultipartUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CompleteAssetMultipartUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parts"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetUploadPartInput"}}}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completeAssetMultipartUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"assetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}},{"kind":"Argument","name":{"kind":"Name","value":"uploadId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}}},{"kind":"Argument","name":{"kind":"Name","value":"parts"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parts"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<CompleteAssetMultipartUploadMutation, CompleteAssetMultipartUploadMutationVariables>;
export const AbortAssetUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AbortAssetUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"abortAssetUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"assetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<AbortAssetUploadMutation, AbortAssetUploadMutationVariables>;
export const FinalizeAssetUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"FinalizeAssetUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"finalizeAssetUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"assetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<FinalizeAssetUploadMutation, FinalizeAssetUploadMutationVariables>;
export const RetryAssetProcessingDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RetryAssetProcessing"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"retryAssetProcessing"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"assetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<RetryAssetProcessingMutation, RetryAssetProcessingMutationVariables>;
export const AssetChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"AssetChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}}]}}]}}]}}]} as unknown as DocumentNode<AssetChangedSubscription, AssetChangedSubscriptionVariables>;
export const CollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"deletedAt"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}}]} as unknown as DocumentNode<CollectionItemQuery, CollectionItemQueryVariables>;
export const CollectionCountsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CollectionCounts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collections"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"itemCount"}}]}}]}}]}}]} as unknown as DocumentNode<CollectionCountsQuery, CollectionCountsQueryVariables>;
export const CollectionTreeNodesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CollectionTreeNodes"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"BooleanValue","value":false}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"StringValue","value":"$tree","block":false}},{"kind":"Argument","name":{"kind":"Name","value":"pAfter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFirst"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}}]}}]}}]} as unknown as DocumentNode<CollectionTreeNodesQuery, CollectionTreeNodesQueryVariables>;
export const CollectionGridItemsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CollectionGridItems"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withReferences"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desc"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"search"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"BooleanValue","value":false}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDesc"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desc"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSearch"},"value":{"kind":"Variable","name":{"kind":"Name","value":"search"}}},{"kind":"Argument","name":{"kind":"Name","value":"pAfter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFirst"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"references"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"inDraft"},"value":{"kind":"BooleanValue","value":true}}]}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withReferences"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ItemReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"deletedAt"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentLinkReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Document"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"location"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"nodeRowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}}]} as unknown as DocumentNode<CollectionGridItemsQuery, CollectionGridItemsQueryVariables>;
export const DeletedCollectionItemsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"DeletedCollectionItems"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletedCollectionItems"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"deletedAt"}},{"kind":"Field","name":{"kind":"Name","value":"deletedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}}]} as unknown as DocumentNode<DeletedCollectionItemsQuery, DeletedCollectionItemsQueryVariables>;
export const PurgeCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"PurgeCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"revision"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"purgeCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRevision"},"value":{"kind":"Variable","name":{"kind":"Name","value":"revision"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<PurgeCollectionItemMutation, PurgeCollectionItemMutationVariables>;
export const CollectionItemCountDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CollectionItemCount"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionByName"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"name"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"itemCount"}}]}}]}}]} as unknown as DocumentNode<CollectionItemCountQuery, CollectionItemCountQueryVariables>;
export const ItemReferenceOptionsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ItemReferenceOptions"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"search"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"filter"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"tree"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"BooleanValue","value":false}},{"kind":"Argument","name":{"kind":"Name","value":"pSearch"},"value":{"kind":"Variable","name":{"kind":"Name","value":"search"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFilter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"filter"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFirst"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"tree"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}}]}}]}}]}}]} as unknown as DocumentNode<ItemReferenceOptionsQuery, ItemReferenceOptionsQueryVariables>;
export const FetchDocumentTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchDocumentTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentTrees"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"WorkspaceBreadcrumbDocument"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"defaultVariant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"WorkspaceBreadcrumbDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchDocumentTreeNodeQuery, FetchDocumentTreeNodeQueryVariables>;
export const FetchSubtreeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchSubtree"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"subtree"},"name":{"kind":"Name","value":"fetchSubtree"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pRootId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchSubtreeQuery, FetchSubtreeQueryVariables>;
export const AddTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"type"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTreeNodeType"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pType"},"value":{"kind":"Variable","name":{"kind":"Name","value":"type"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDocumentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddTreeNodeMutation, AddTreeNodeMutationVariables>;
export const MoveTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"MoveTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"moveTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<MoveTreeNodeMutation, MoveTreeNodeMutationVariables>;
export const ReorderTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ReorderTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reorderTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}}]}}]}}]}}]} as unknown as DocumentNode<ReorderTreeNodeMutation, ReorderTreeNodeMutationVariables>;
export const DeleteTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteTreeNodeMutation, DeleteTreeNodeMutationVariables>;
export const CreateDocumentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateDocument"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Base64EncodedBinary"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createDocumentWithContent"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pRowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pData"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]}}]} as unknown as DocumentNode<CreateDocumentMutation, CreateDocumentMutationVariables>;
export const CreateDocumentFromTemplateDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateDocumentFromTemplate"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"templateId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createDocumentFromTemplate"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pRowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pTemplateId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"templateId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"type"}}]}}]}}]}}]} as unknown as DocumentNode<CreateDocumentFromTemplateMutation, CreateDocumentFromTemplateMutationVariables>;
export const RenameTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RenameTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"renameTreeNodeName"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<RenameTreeNodeMutation, RenameTreeNodeMutationVariables>;
export const AddFolderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddFolder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"EnumValue","value":"folder"}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddFolderMutation, AddFolderMutationVariables>;
export const DocumentTreeChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"DocumentTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"row"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<DocumentTreeChangedSubscription, DocumentTreeChangedSubscriptionVariables>;
export const UpdateTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"icon"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pIcon"},"value":{"kind":"Variable","name":{"kind":"Name","value":"icon"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<UpdateTreeNodeMutation, UpdateTreeNodeMutationVariables>;
export const DuplicateTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DuplicateTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"duplicateTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<DuplicateTreeNodeMutation, DuplicateTreeNodeMutationVariables>;
export const FetchDocumentVariantsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchDocumentVariants"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentVariants"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"documentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentVariant"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<FetchDocumentVariantsQuery, FetchDocumentVariantsQueryVariables>;
export const CreateDocumentVariantDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateDocumentVariant"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"displayName"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"startAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"endAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createDocumentVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pDocumentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDisplayName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"displayName"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pStartAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"startAt"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pEndAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"endAt"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentVariant"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<CreateDocumentVariantMutation, CreateDocumentVariantMutationVariables>;
export const UpdateDocumentVariantSettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateDocumentVariantSettings"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"displayName"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"startAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"endAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clearStart"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clearEnd"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateDocumentVariantSettings"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDisplayName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"displayName"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pStartAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"startAt"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pEndAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"endAt"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pClearStart"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clearStart"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pClearEnd"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clearEnd"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentVariant"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<UpdateDocumentVariantSettingsMutation, UpdateDocumentVariantSettingsMutationVariables>;
export const DeleteDocumentVariantDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteDocumentVariant"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteDocumentVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<DeleteDocumentVariantMutation, DeleteDocumentVariantMutationVariables>;
export const QueueVariantUnpublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"QueueVariantUnpublish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"queueVariantUnpublish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<QueueVariantUnpublishMutation, QueueVariantUnpublishMutationVariables>;
export const QueueVariantPublishContentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"QueueVariantPublishContent"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"queueVariantPublishContent"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<QueueVariantPublishContentMutation, QueueVariantPublishContentMutationVariables>;
export const DocumentVariantChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"DocumentVariantChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentVariantChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"affectedSlugPaths"}},{"kind":"Field","name":{"kind":"Name","value":"affectedSymbolId"}}]}}]}}]}}]} as unknown as DocumentNode<DocumentVariantChangedSubscription, DocumentVariantChangedSubscriptionVariables>;
export const ContentPublishingAssetsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ContentPublishingAssets"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetIds"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"variantsPublishingAssets"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pAssetIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetIds"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"affectedSlugPaths"}},{"kind":"Field","name":{"kind":"Name","value":"affectedSymbolId"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionsPublishingAssets"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pAssetIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetIds"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]}}]} as unknown as DocumentNode<ContentPublishingAssetsQuery, ContentPublishingAssetsQueryVariables>;
export const DocumentVariantChangedForDocumentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"DocumentVariantChangedForDocument"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentVariantChangedForDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"documentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentVariant"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<DocumentVariantChangedForDocumentSubscription, DocumentVariantChangedForDocumentSubscriptionVariables>;
export const SyncContentIndexSpecDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SyncContentIndexSpec"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"spec"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"syncContentIndexSpec"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"spec"},"value":{"kind":"Variable","name":{"kind":"Name","value":"spec"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"changed"}}]}}]}}]} as unknown as DocumentNode<SyncContentIndexSpecMutation, SyncContentIndexSpecMutationVariables>;
export const FetchPreviewSnapshotDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchPreviewSnapshot"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"at"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"publishedSymbols"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}},{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}},{"kind":"Argument","name":{"kind":"Name","value":"publishedSymbols"},"value":{"kind":"Variable","name":{"kind":"Name","value":"publishedSymbols"}}}]}]}}]}}]} as unknown as DocumentNode<FetchPreviewSnapshotQuery, FetchPreviewSnapshotQueryVariables>;
export const DraftPublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"DraftPublish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"draftPublish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishSummary"}},{"kind":"Field","name":{"kind":"Name","value":"publishOperations"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"status"},"value":{"kind":"EnumValue","value":"pending"}}]}},{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"EnumValue","value":"PRIMARY_KEY_ASC"}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"totalCount"}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishOp"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishSummary"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Publish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"appliedAt"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishOp"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationAdd"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"addedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"addedSlug"},"name":{"kind":"Name","value":"slug"}},{"kind":"Field","alias":{"kind":"Name","value":"addedNodeType"},"name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationMove"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newParentId"}},{"kind":"Field","name":{"kind":"Name","value":"newOrderIndex"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationRenameSlug"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newSlug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUpdateMetadata"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"updatedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"updatedType"},"name":{"kind":"Name","value":"type"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationDelete"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}},{"kind":"Field","name":{"kind":"Name","value":"itemTitle"}},{"kind":"Field","name":{"kind":"Name","value":"deletedNode"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationPublishContent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}},{"kind":"Field","name":{"kind":"Name","value":"itemTitle"}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUnpublish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}},{"kind":"Field","name":{"kind":"Name","value":"itemTitle"}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}}]}}]} as unknown as DocumentNode<DraftPublishQuery, DraftPublishQueryVariables>;
export const PendingVariantOpDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"PendingVariantOp"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"operation"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOpKind"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"draftPublish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"publishOperations"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"targetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"operation"},"value":{"kind":"Variable","name":{"kind":"Name","value":"operation"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"status"},"value":{"kind":"EnumValue","value":"pending"}}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]}}]} as unknown as DocumentNode<PendingVariantOpQuery, PendingVariantOpQueryVariables>;
export const SubmitPublishUiDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SubmitPublishUI"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"opIds"}},"type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"excludeOpIds"}},"type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"comment"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"submitPublish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pPublishId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOpIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"opIds"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pExcludeOpIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"excludeOpIds"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pComment"},"value":{"kind":"Variable","name":{"kind":"Name","value":"comment"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishSummary"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishSummary"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Publish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"appliedAt"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<SubmitPublishUiMutation, SubmitPublishUiMutationVariables>;
export const LatestSubmittedPublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"LatestSubmittedPublish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"latestSubmittedPublish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}}]}}]}}]} as unknown as DocumentNode<LatestSubmittedPublishQuery, LatestSubmittedPublishQueryVariables>;
export const PublishChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"PublishChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"publish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}}]}}]}}]}}]} as unknown as DocumentNode<PublishChangedSubscription, PublishChangedSubscriptionVariables>;
export const PublishOperationChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"PublishOperationChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishOperationChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"affectsVariantOps"}},{"kind":"Field","name":{"kind":"Name","value":"affectedCollection"}}]}}]}}]} as unknown as DocumentNode<PublishOperationChangedSubscription, PublishOperationChangedSubscriptionVariables>;
export const HydratePublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"HydratePublish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"affectedTargets"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPaths"}},{"kind":"Field","name":{"kind":"Name","value":"subtreeSlugPaths"}},{"kind":"Field","name":{"kind":"Name","value":"variantIds"}},{"kind":"Field","name":{"kind":"Name","value":"symbolIds"}},{"kind":"Field","name":{"kind":"Name","value":"symbolSlugPaths"}},{"kind":"Field","name":{"kind":"Name","value":"collectionNames"}},{"kind":"Field","name":{"kind":"Name","value":"collectionItemIds"}},{"kind":"Field","name":{"kind":"Name","value":"bulkCollectionNames"}}]}}]}}]}}]} as unknown as DocumentNode<HydratePublishQuery, HydratePublishQueryVariables>;
export const NodeUsagesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"NodeUsages"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"danglingOnly"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"treeNodeUsages"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDanglingOnly"},"value":{"kind":"Variable","name":{"kind":"Name","value":"danglingOnly"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageReference"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Document"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"location"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"nodeRowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"collection"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageReference"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ContentRef"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"inDraft"}},{"kind":"Field","name":{"kind":"Name","value":"inPublished"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"sourceItem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentLinkReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ItemReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}}]}}]}}]} as unknown as DocumentNode<NodeUsagesQuery, NodeUsagesQueryVariables>;
export const ItemUsagesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ItemUsages"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"itemIds"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemUsages"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pItemIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"itemIds"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageReference"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Document"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"location"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"nodeRowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"collection"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageReference"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ContentRef"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"inDraft"}},{"kind":"Field","name":{"kind":"Name","value":"inPublished"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"sourceItem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentLinkReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ItemReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}}]}}]}}]} as unknown as DocumentNode<ItemUsagesQuery, ItemUsagesQueryVariables>;
export const PublishReferenceWarningsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"PublishReferenceWarnings"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"opIds"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"excludeOpIds"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishReferenceWarnings"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublishId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}}},{"kind":"Argument","name":{"kind":"Name","value":"pOpIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"opIds"}}},{"kind":"Argument","name":{"kind":"Name","value":"pExcludeOpIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"excludeOpIds"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageReference"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Document"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"location"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"nodeRowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"collection"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageReference"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ContentRef"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"inDraft"}},{"kind":"Field","name":{"kind":"Name","value":"inPublished"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"sourceItem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentLinkReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ItemReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}}]}}]}}]} as unknown as DocumentNode<PublishReferenceWarningsQuery, PublishReferenceWarningsQueryVariables>;
export const AssetDeliveryDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetDelivery"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"requests"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetDeliveryRequest"}}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"image"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"ImageDeliveryInput"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetDelivery"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"requests"},"value":{"kind":"Variable","name":{"kind":"Name","value":"requests"}}},{"kind":"Argument","name":{"kind":"Name","value":"image"},"value":{"kind":"Variable","name":{"kind":"Name","value":"image"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"mimeType"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}},{"kind":"Field","name":{"kind":"Name","value":"src"}},{"kind":"Field","name":{"kind":"Name","value":"sources"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"transform"}}]}}]}}]} as unknown as DocumentNode<AssetDeliveryQuery, AssetDeliveryQueryVariables>;
export const OrphanedDocumentsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"OrphanedDocuments"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"trees"}},"type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"TreeKind"}}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"orphanedDocuments"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}},{"kind":"Argument","name":{"kind":"Name","value":"pTrees"},"value":{"kind":"Variable","name":{"kind":"Name","value":"trees"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OrphanedDocumentRow"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OrphanedDocumentRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"OrphanedDocument"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"parentNodeId"}},{"kind":"Field","name":{"kind":"Name","value":"baselineVariantId"}},{"kind":"Field","name":{"kind":"Name","value":"deletedAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastKnownName"}},{"kind":"Field","name":{"kind":"Name","value":"lastKnownSlugPath"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"wasPublished"}},{"kind":"Field","name":{"kind":"Name","value":"sourceKind"}},{"kind":"Field","name":{"kind":"Name","value":"sourceOpId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"deletedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<OrphanedDocumentsQuery, OrphanedDocumentsQueryVariables>;
export const DocumentPublishHistoryDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"DocumentPublishHistory"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"condition"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentPublishHistoryCondition"}},"defaultValue":{"kind":"ObjectValue","fields":[]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentPublishHistories"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}},{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"Variable","name":{"kind":"Name","value":"condition"}}},{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"ListValue","values":[{"kind":"EnumValue","value":"CREATED_AT_DESC"}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentPublishHistoryRow"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentPublishHistoryRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentPublishHistory"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}},{"kind":"Field","name":{"kind":"Name","value":"publishId"}},{"kind":"Field","name":{"kind":"Name","value":"action"}},{"kind":"Field","name":{"kind":"Name","value":"publishedBy"}},{"kind":"Field","name":{"kind":"Name","value":"publishedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<DocumentPublishHistoryQuery, DocumentPublishHistoryQueryVariables>;
export const DocumentPublishHistoryDiffDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"DocumentPublishHistoryDiff"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"historyId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentPublishHistory"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"historyId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"content"}},{"kind":"Field","name":{"kind":"Name","value":"metadata"}},{"kind":"Field","name":{"kind":"Name","value":"previous"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"content"}},{"kind":"Field","name":{"kind":"Name","value":"metadata"}}]}}]}}]}}]} as unknown as DocumentNode<DocumentPublishHistoryDiffQuery, DocumentPublishHistoryDiffQueryVariables>;
export const RestoreDeletedTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestoreDeletedTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newName"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreDeletedTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pTargetParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRestoreToRoot"},"value":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newName"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<RestoreDeletedTreeNodeMutation, RestoreDeletedTreeNodeMutationVariables>;
export const RestoreDeletedSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestoreDeletedSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newName"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreDeletedSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pTargetParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRestoreToRoot"},"value":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newName"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}}]}}]}}]} as unknown as DocumentNode<RestoreDeletedSymbolNodeMutation, RestoreDeletedSymbolNodeMutationVariables>;
export const RestoreDeletedTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestoreDeletedTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newName"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreDeletedTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pTargetParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRestoreToRoot"},"value":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newName"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}}]}}]}}]} as unknown as DocumentNode<RestoreDeletedTemplateNodeMutation, RestoreDeletedTemplateNodeMutationVariables>;
export const RestoreDeletedAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestoreDeletedAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newName"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreDeletedAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pTargetParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRestoreToRoot"},"value":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newName"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}}]}}]}}]} as unknown as DocumentNode<RestoreDeletedAssetNodeMutation, RestoreDeletedAssetNodeMutationVariables>;
export const RestoreDocumentContentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestoreDocumentContent"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"historyId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreDocumentContent"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pHistoryId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"historyId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]}}]} as unknown as DocumentNode<RestoreDocumentContentMutation, RestoreDocumentContentMutationVariables>;
export const DocumentContentRestoredDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"DocumentContentRestored"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentContentRestored"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"documentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}}]}}]}}]} as unknown as DocumentNode<DocumentContentRestoredSubscription, DocumentContentRestoredSubscriptionVariables>;
export const FetchPublishedPageBySlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchPublishedPageBySlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"at"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvePublishedPage"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"slugPath"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}}},{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}]},{"kind":"Field","name":{"kind":"Name","value":"inlinedSymbolIds"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}]},{"kind":"Field","name":{"kind":"Name","value":"activeVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"FetchedVariant"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedMetadata"}}]}}]} as unknown as DocumentNode<FetchPublishedPageBySlugQuery, FetchPublishedPageBySlugQueryVariables>;
export const FetchDraftPageBySlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchDraftPageBySlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvePage"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"slugPath"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}}},{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]},{"kind":"Field","name":{"kind":"Name","value":"inlinedSymbolIds"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]},{"kind":"Field","name":{"kind":"Name","value":"activeVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"FetchedVariant"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedMetadata"}}]}}]} as unknown as DocumentNode<FetchDraftPageBySlugQuery, FetchDraftPageBySlugQueryVariables>;
export const FetchPublishedSymbolBySlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchPublishedSymbolBySlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"at"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvePublishedSymbol"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"slugPath"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}}},{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}]},{"kind":"Field","name":{"kind":"Name","value":"inlinedSymbolIds"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}]},{"kind":"Field","name":{"kind":"Name","value":"activeVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"at"},"value":{"kind":"Variable","name":{"kind":"Name","value":"at"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"FetchedVariant"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedMetadata"}}]}}]} as unknown as DocumentNode<FetchPublishedSymbolBySlugQuery, FetchPublishedSymbolBySlugQueryVariables>;
export const FetchDraftSymbolBySlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchDraftSymbolBySlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolveSymbol"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"slugPath"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}}},{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]},{"kind":"Field","name":{"kind":"Name","value":"inlinedSymbolIds"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]},{"kind":"Field","name":{"kind":"Name","value":"activeVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"variantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"FetchedVariant"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedMetadata"}}]}}]} as unknown as DocumentNode<FetchDraftSymbolBySlugQuery, FetchDraftSymbolBySlugQueryVariables>;
export const FetchSymbolTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchSymbolTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"symbolTrees"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"defaultVariant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchSymbolTreeNodeQuery, FetchSymbolTreeNodeQueryVariables>;
export const FetchSymbolSubtreeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchSymbolSubtree"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"subtree"},"name":{"kind":"Name","value":"fetchSymbolSubtree"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pRootId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchSymbolSubtreeQuery, FetchSymbolSubtreeQueryVariables>;
export const AddSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTreeNodeType"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDocumentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddSymbolNodeMutation, AddSymbolNodeMutationVariables>;
export const AddSymbolFolderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddSymbolFolder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"EnumValue","value":"folder"}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddSymbolFolderMutation, AddSymbolFolderMutationVariables>;
export const MoveSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"MoveSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"moveSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<MoveSymbolNodeMutation, MoveSymbolNodeMutationVariables>;
export const ReorderSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ReorderSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reorderSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}}]}}]}}]}}]} as unknown as DocumentNode<ReorderSymbolNodeMutation, ReorderSymbolNodeMutationVariables>;
export const DeleteSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteSymbolNodeMutation, DeleteSymbolNodeMutationVariables>;
export const RenameSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RenameSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"renameSymbolNodeName"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<RenameSymbolNodeMutation, RenameSymbolNodeMutationVariables>;
export const SymbolTreeChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"SymbolTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"symbolTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"row"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<SymbolTreeChangedSubscription, SymbolTreeChangedSubscriptionVariables>;
export const CreateSymbolDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateSymbol"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"symbolId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Base64EncodedBinary"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createSymbolWithDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pSymbolId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"symbolId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pData"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<CreateSymbolMutation, CreateSymbolMutationVariables>;
export const UpdateSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"icon"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pIcon"},"value":{"kind":"Variable","name":{"kind":"Name","value":"icon"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<UpdateSymbolNodeMutation, UpdateSymbolNodeMutationVariables>;
export const DuplicateSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DuplicateSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"duplicateSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<DuplicateSymbolNodeMutation, DuplicateSymbolNodeMutationVariables>;
export const FetchTemplateTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchTemplateTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"templateTrees"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchTemplateTreeNodeQuery, FetchTemplateTreeNodeQueryVariables>;
export const FetchTemplateSubtreeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchTemplateSubtree"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"subtree"},"name":{"kind":"Name","value":"fetchTemplateSubtree"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pRootId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchTemplateSubtreeQuery, FetchTemplateSubtreeQueryVariables>;
export const AddTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTreeNodeType"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDocumentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddTemplateNodeMutation, AddTemplateNodeMutationVariables>;
export const AddTemplateFolderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddTemplateFolder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"EnumValue","value":"folder"}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddTemplateFolderMutation, AddTemplateFolderMutationVariables>;
export const MoveTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"MoveTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"moveTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<MoveTemplateNodeMutation, MoveTemplateNodeMutationVariables>;
export const ReorderTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ReorderTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reorderTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}}]}}]}}]}}]} as unknown as DocumentNode<ReorderTemplateNodeMutation, ReorderTemplateNodeMutationVariables>;
export const DeleteTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteTemplateNodeMutation, DeleteTemplateNodeMutationVariables>;
export const RenameTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RenameTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"renameTemplateNodeName"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<RenameTemplateNodeMutation, RenameTemplateNodeMutationVariables>;
export const TemplateTreeChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"TemplateTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"templateTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"row"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<TemplateTreeChangedSubscription, TemplateTreeChangedSubscriptionVariables>;
export const CreateTemplateDocumentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateTemplateDocument"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Base64EncodedBinary"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createDocumentWithContent"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pRowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pData"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]}}]} as unknown as DocumentNode<CreateTemplateDocumentMutation, CreateTemplateDocumentMutationVariables>;
export const UpdateTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"icon"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pIcon"},"value":{"kind":"Variable","name":{"kind":"Name","value":"icon"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<UpdateTemplateNodeMutation, UpdateTemplateNodeMutationVariables>;
export const DuplicateTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DuplicateTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"duplicateTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<DuplicateTemplateNodeMutation, DuplicateTemplateNodeMutationVariables>;
export const ContentCollectionItemsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ContentCollectionItems"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"published"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"filter"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desc"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"search"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"offset"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"fields"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"expand"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withExpand"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withAncestors"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedAncestors"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"referencedBy"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionReferrersRead"}}}}},"defaultValue":{"kind":"ListValue","values":[]}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedBy"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFilter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"filter"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDesc"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desc"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSearch"},"value":{"kind":"Variable","name":{"kind":"Name","value":"search"}}},{"kind":"Argument","name":{"kind":"Name","value":"pAfter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}},{"kind":"Argument","name":{"kind":"Name","value":"pOffset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"offset"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFirst"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionPageItem"}},{"kind":"Field","name":{"kind":"Name","value":"referencedBy"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"reads"},"value":{"kind":"Variable","name":{"kind":"Name","value":"referencedBy"}}},{"kind":"Argument","name":{"kind":"Name","value":"published"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedBy"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"referrers"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionReferrer"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemRead"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionPageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withAncestors"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}}]}},{"kind":"Field","name":{"kind":"Name","value":"referencedItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pExpand"},"value":{"kind":"Variable","name":{"kind":"Name","value":"expand"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withExpand"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedAncestors"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionReferrer"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionReferrer"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}},{"kind":"Field","name":{"kind":"Name","value":"data"}}]}}]} as unknown as DocumentNode<ContentCollectionItemsQuery, ContentCollectionItemsQueryVariables>;
export const ContentCollectionItemsBatchDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ContentCollectionItemsBatch"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"queries"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItemsRead"}}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"published"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"fields"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"expand"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withExpand"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withAncestors"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedAncestors"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemsBatch"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"queries"},"value":{"kind":"Variable","name":{"kind":"Name","value":"queries"}}},{"kind":"Argument","name":{"kind":"Name","value":"published"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionPageItem"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemRead"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionPageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withAncestors"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}}]}},{"kind":"Field","name":{"kind":"Name","value":"referencedItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pExpand"},"value":{"kind":"Variable","name":{"kind":"Name","value":"expand"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withExpand"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedAncestors"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}}]}}]}}]}}]} as unknown as DocumentNode<ContentCollectionItemsBatchQuery, ContentCollectionItemsBatchQueryVariables>;
export const ContentCollectionItemsCountDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ContentCollectionItemsCount"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"published"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"filter"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"search"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"cap"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemsCount"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFilter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"filter"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSearch"},"value":{"kind":"Variable","name":{"kind":"Name","value":"search"}}},{"kind":"Argument","name":{"kind":"Name","value":"pCap"},"value":{"kind":"Variable","name":{"kind":"Name","value":"cap"}}}]}]}}]} as unknown as DocumentNode<ContentCollectionItemsCountQuery, ContentCollectionItemsCountQueryVariables>;
export const ContentCreateCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentCreateCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"item"},"name":{"kind":"Name","value":"createCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pData"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemDraft"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]} as unknown as DocumentNode<ContentCreateCollectionItemMutation, ContentCreateCollectionItemMutationVariables>;
export const ContentUpdateCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentUpdateCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"revision"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"item"},"name":{"kind":"Name","value":"updateCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pData"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRevision"},"value":{"kind":"Variable","name":{"kind":"Name","value":"revision"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemDraft"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]} as unknown as DocumentNode<ContentUpdateCollectionItemMutation, ContentUpdateCollectionItemMutationVariables>;
export const ContentDeleteCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentDeleteCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"revision"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"item"},"name":{"kind":"Name","value":"deleteCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRevision"},"value":{"kind":"Variable","name":{"kind":"Name","value":"revision"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemDraft"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]} as unknown as DocumentNode<ContentDeleteCollectionItemMutation, ContentDeleteCollectionItemMutationVariables>;
export const ContentRestoreCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentRestoreCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"revision"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"toRoot"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}},"defaultValue":{"kind":"BooleanValue","value":false}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"item"},"name":{"kind":"Name","value":"restoreCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRevision"},"value":{"kind":"Variable","name":{"kind":"Name","value":"revision"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pData"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pTargetParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRestoreToRoot"},"value":{"kind":"Variable","name":{"kind":"Name","value":"toRoot"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemDraft"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]} as unknown as DocumentNode<ContentRestoreCollectionItemMutation, ContentRestoreCollectionItemMutationVariables>;
export const ContentMoveCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentMoveCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"item"},"name":{"kind":"Name","value":"moveCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemDraft"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]} as unknown as DocumentNode<ContentMoveCollectionItemMutation, ContentMoveCollectionItemMutationVariables>;
export const ContentUnpublishCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentUnpublishCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"queueCollectionItemUnpublish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<ContentUnpublishCollectionItemMutation, ContentUnpublishCollectionItemMutationVariables>;
export const ContentImportCollectionItemsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentImportCollectionItems"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"items"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"importCollectionItems"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pItems"},"value":{"kind":"Variable","name":{"kind":"Name","value":"items"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<ContentImportCollectionItemsMutation, ContentImportCollectionItemsMutationVariables>;
export const ContentCollectionChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"ContentCollectionChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collection"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"Field","name":{"kind":"Name","value":"itemIds"}}]}}]}}]} as unknown as DocumentNode<ContentCollectionChangedSubscription, ContentCollectionChangedSubscriptionVariables>;
export const AssetFieldPreviewsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetFieldPreviews"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"ids"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetPreviews"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"ids"},"value":{"kind":"Variable","name":{"kind":"Name","value":"ids"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetFieldEnrichment"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetFieldEnrichment"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}}]}}]} as unknown as DocumentNode<AssetFieldPreviewsQuery, AssetFieldPreviewsQueryVariables>;
export const AssetWatermarkConfigDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetWatermarkConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetWatermarkConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"position"}},{"kind":"Field","name":{"kind":"Name","value":"positions"}}]}}]}}]} as unknown as DocumentNode<AssetWatermarkConfigQuery, AssetWatermarkConfigQueryVariables>;
export const AssetRecordChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"AssetRecordChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}}]}}]}}]} as unknown as DocumentNode<AssetRecordChangedSubscription, AssetRecordChangedSubscriptionVariables>;
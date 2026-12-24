/* eslint-disable */
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** All input for the `addSymbolNode` mutation. */
export type AddSymbolNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pDocumentId?: string | null | undefined;
  pName?: string | null | undefined;
  pNodeType?: SymbolTreeNodeType | null | undefined;
  pOrderIndex?: string | null | undefined;
  pParentId?: string | null | undefined;
  pSlug?: string | null | undefined;
};

/** All input for the `addTemplateNode` mutation. */
export type AddTemplateNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pDocumentId?: string | null | undefined;
  pName?: string | null | undefined;
  pNodeType?: TemplateTreeNodeType | null | undefined;
  pOrderIndex?: string | null | undefined;
  pParentId?: string | null | undefined;
  pSlug?: string | null | undefined;
};

/** All input for the `addTreeNode` mutation. */
export type AddTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pDocumentId?: string | null | undefined;
  pName?: string | null | undefined;
  pNodeType?: DocumentTreeNodeType | null | undefined;
  pOrderIndex?: string | null | undefined;
  pParentId?: string | null | undefined;
  pSlug?: string | null | undefined;
  pType?: string | null | undefined;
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

/** All input for the `banUser` mutation. */
export type BanUserInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pExpiresAt?: string | null | undefined;
  pReason?: string | null | undefined;
  pUserId?: string | null | undefined;
};

export type CreateAssetUploadInput = {
  contentType: string;
  filename: string;
  name?: string | null | undefined;
  orderIndex?: string | null | undefined;
  /** Parent folder; null places the asset at the tree root. */
  parentId?: string | null | undefined;
  sizeBytes: string;
  slug: string;
};

export type CreateAvatarUploadInput = {
  contentType: string;
  sizeBytes: string;
};

/** All input for the `createDocumentVariant` mutation. */
export type CreateDocumentVariantInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pDisplayName?: string | null | undefined;
  pDocumentId?: string | null | undefined;
  pEndAt?: string | null | undefined;
  pOrderIndex?: string | null | undefined;
  pStartAt?: string | null | undefined;
  pVariantId?: string | null | undefined;
};

export type CreatePageInput = {
  /** Id of the new document; null generates one. */
  documentId?: string | null | undefined;
  /** Top-level properties to set, default the keys of `properties`; a named property `properties` lacks is removed. */
  fields?: Array<string> | null | undefined;
  name: string;
  /** Fractional sibling key; null places the page after the last child of its parent. */
  orderIndex?: string | null | undefined;
  /** Page or folder to create the page under; null creates it at the root. */
  parentId?: string | null | undefined;
  /** Values of the properties to set, over the template's. The app validates them against its document type; the backend stores them as given. */
  properties?: unknown;
  /** Empty only for the homepage, a page at the root. */
  slug: string;
  /** Document id of the template whose content and properties the page starts from. */
  templateId?: string | null | undefined;
  /** Document type of a blank page. A page from a template takes the template's type. */
  type?: string | null | undefined;
};

export type CreateSymbolInput = {
  /** Id of the new document; null generates one. */
  documentId?: string | null | undefined;
  name: string;
  /** Fractional sibling key; null places the symbol after the last child of its parent. */
  orderIndex?: string | null | undefined;
  /** Folder to create the symbol in; null creates it at the root. */
  parentId?: string | null | undefined;
  slug: string;
};

export type CreateTemplateInput = {
  /** Id of the new document; null generates one. */
  documentId?: string | null | undefined;
  /** Top-level properties to set, default the keys of `properties`; a named property `properties` lacks is removed. */
  fields?: Array<string> | null | undefined;
  name: string;
  /** Fractional sibling key; null places the template after the last child of its parent. */
  orderIndex?: string | null | undefined;
  /** Folder to create the template in; null creates it at the root. */
  parentId?: string | null | undefined;
  /** Values of the properties to set, over the template's. The app validates them against its document type; the backend stores them as given. */
  properties?: unknown;
  slug: string;
  /** Document id of the template whose content and properties the new one starts from. */
  templateId?: string | null | undefined;
  /** Document type of a blank template. A template from another one takes its type. */
  type?: string | null | undefined;
};

/** All input for the `deleteAssetNode` mutation. */
export type DeleteAssetNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pNodeId: string;
};

/** All input for the `deleteCollectionItem` mutation. */
export type DeleteCollectionItemInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pId?: string | null | undefined;
  pRevision?: number | null | undefined;
};

/** All input for the `deleteDocumentVariant` mutation. */
export type DeleteDocumentVariantInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pVariantId?: string | null | undefined;
};

/** All input for the `deleteTreeNode` mutation. */
export type DeleteTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pNodeId: string;
};

export type DocumentTreeNodeType =
  | 'document'
  | 'folder';

export type InvitationInput = {
  email: string;
  /** Display name; defaults to the part of the email before the @. */
  name?: string | null | undefined;
  role?: UserRole | null | undefined;
};

/** All input for the `moveTreeNode` mutation. */
export type MoveTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pNewOrderIndex?: string | null | undefined;
  pNewParentId?: string | null | undefined;
  pNodeId?: string | null | undefined;
};

/** All input for the `queueVariantUnpublish` mutation. */
export type QueueVariantUnpublishInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pVariantId?: string | null | undefined;
};

/** All input for the `renameTreeNodeName` mutation. */
export type RenameTreeNodeNameInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pNewName: string;
  pNodeId: string;
};

/** All input for the `renameTreeNodeSlug` mutation. */
export type RenameTreeNodeSlugInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pNewSlug: string;
  pNodeId: string;
};

/** All input for the `restoreCollectionItem` mutation. */
export type RestoreCollectionItemInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pData?: unknown;
  pId?: string | null | undefined;
  pRestoreToRoot?: boolean | null | undefined;
  pRevision?: number | null | undefined;
  pTargetParentId?: string | null | undefined;
};

/** All input for the `restoreDeletedAssetNode` mutation. */
export type RestoreDeletedAssetNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pNewName?: string | null | undefined;
  pNewSlug?: string | null | undefined;
  pNodeId?: string | null | undefined;
  pRestoreToRoot?: boolean | null | undefined;
  pTargetParentId?: string | null | undefined;
};

/** All input for the `restoreDeletedTreeNode` mutation. */
export type RestoreDeletedTreeNodeInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pNewName?: string | null | undefined;
  pNewSlug?: string | null | undefined;
  pNodeId?: string | null | undefined;
  pRestoreToRoot?: boolean | null | undefined;
  pTargetParentId?: string | null | undefined;
};

/** All input for the `setUserRole` mutation. */
export type SetUserRoleInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pRole?: UserRole | null | undefined;
  pUserId?: string | null | undefined;
};

/** All input for the `submitPublish` mutation. */
export type SubmitPublishInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pComment?: string | null | undefined;
  pExcludeOpIds?: Array<string | null | undefined> | null | undefined;
  pOpIds?: Array<string | null | undefined> | null | undefined;
  pPublishId?: string | null | undefined;
};

export type SymbolTreeNodeType =
  | 'folder'
  | 'symbol';

export type TemplateTreeNodeType =
  | 'folder'
  | 'template';

/** All input for the `updateAssetMetadata` mutation. */
export type UpdateAssetMetadataInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pAltText?: string | null | undefined;
  pAssetId?: string | null | undefined;
  pCaption?: string | null | undefined;
  pCustomMetadata?: unknown;
  pRevision?: number | null | undefined;
  pTags?: Array<string | null | undefined> | null | undefined;
  pWatermark?: boolean | null | undefined;
  pWatermarkPosition?: AssetAnchor | null | undefined;
};

/** All input for the `updateCollectionItem` mutation. */
export type UpdateCollectionItemInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pData?: unknown;
  pId?: string | null | undefined;
  pRevision?: number | null | undefined;
};

/** All input for the `updateDocumentVariantSettings` mutation. */
export type UpdateDocumentVariantSettingsInput = {
  /**
   * An arbitrary string value with no semantic meaning. Will be included in the
   * payload verbatim. May be used to track mutations by the client.
   */
  clientMutationId?: string | null | undefined;
  pClearEnd?: boolean | null | undefined;
  pClearStart?: boolean | null | undefined;
  pDisplayName?: string | null | undefined;
  pEndAt?: string | null | undefined;
  pOrderIndex?: string | null | undefined;
  pStartAt?: string | null | undefined;
  pVariantId?: string | null | undefined;
};

/** Application role of a user. Mirrors the roles in `src/lib/permissions.ts`. */
export type UserRole =
  | 'admin'
  | 'publisher'
  | 'user';

export type SeedCreateAvatarUploadMutationVariables = Exact<{
  input: CreateAvatarUploadInput;
}>;


export type SeedCreateAvatarUploadMutation = { createAvatarUpload: { userAssetId: string, method: string, url: string, headers: unknown } | null };

export type SeedFinalizeAvatarUploadMutationVariables = Exact<{
  id: string;
}>;


export type SeedFinalizeAvatarUploadMutation = { finalizeAvatarUpload: { image: string } | null };

export type SeedAddAssetFolderMutationVariables = Exact<{
  slug: string;
  name: string;
  parentId?: string | null | undefined;
  orderIndex: string;
}>;


export type SeedAddAssetFolderMutation = { addAssetNode: { result: { rowId: string } | null } | null };

export type SeedCreateAssetUploadMutationVariables = Exact<{
  input: CreateAssetUploadInput;
}>;


export type SeedCreateAssetUploadMutation = { createAssetUpload: { method: string, url: string, headers: unknown, asset: { rowId: string } | null } | null };

export type SeedFinalizeAssetUploadMutationVariables = Exact<{
  assetId: string;
}>;


export type SeedFinalizeAssetUploadMutation = { finalizeAssetUpload: { asset: { rowId: string } | null } | null };

export type SeedDescribeAssetMutationVariables = Exact<{
  input: UpdateAssetMetadataInput;
}>;


export type SeedDescribeAssetMutation = { updateAssetMetadata: { clientMutationId: string | null } | null };

export type SeedInviteUserMutationVariables = Exact<{
  input: InvitationInput;
}>;


export type SeedInviteUserMutation = { inviteUser: { user: { rowId: string } | null } | null };

export type SeedUpdateCollectionItemMutationVariables = Exact<{
  input: UpdateCollectionItemInput;
}>;


export type SeedUpdateCollectionItemMutation = { updateCollectionItem: { clientMutationId: string | null } | null };

export type SeedDeleteCollectionItemMutationVariables = Exact<{
  input: DeleteCollectionItemInput;
}>;


export type SeedDeleteCollectionItemMutation = { deleteCollectionItem: { clientMutationId: string | null } | null };

export type SeedRestoreCollectionItemMutationVariables = Exact<{
  input: RestoreCollectionItemInput;
}>;


export type SeedRestoreCollectionItemMutation = { restoreCollectionItem: { clientMutationId: string | null } | null };

export type SeedDeleteAssetNodeMutationVariables = Exact<{
  input: DeleteAssetNodeInput;
}>;


export type SeedDeleteAssetNodeMutation = { deleteAssetNode: { clientMutationId: string | null } | null };

export type SeedRestoreAssetNodeMutationVariables = Exact<{
  input: RestoreDeletedAssetNodeInput;
}>;


export type SeedRestoreAssetNodeMutation = { restoreDeletedAssetNode: { clientMutationId: string | null } | null };

export type SeedMoveTreeNodeMutationVariables = Exact<{
  input: MoveTreeNodeInput;
}>;


export type SeedMoveTreeNodeMutation = { moveTreeNode: { clientMutationId: string | null } | null };

export type SeedRenameTreeNodeSlugMutationVariables = Exact<{
  input: RenameTreeNodeSlugInput;
}>;


export type SeedRenameTreeNodeSlugMutation = { renameTreeNodeSlug: { clientMutationId: string | null } | null };

export type SeedRenameTreeNodeNameMutationVariables = Exact<{
  input: RenameTreeNodeNameInput;
}>;


export type SeedRenameTreeNodeNameMutation = { renameTreeNodeName: { clientMutationId: string | null } | null };

export type SeedDeleteTreeNodeMutationVariables = Exact<{
  input: DeleteTreeNodeInput;
}>;


export type SeedDeleteTreeNodeMutation = { deleteTreeNode: { clientMutationId: string | null } | null };

export type SeedRestoreTreeNodeMutationVariables = Exact<{
  input: RestoreDeletedTreeNodeInput;
}>;


export type SeedRestoreTreeNodeMutation = { restoreDeletedTreeNode: { clientMutationId: string | null } | null };

export type SeedCreateRedirectMutationVariables = Exact<{
  data: unknown;
}>;


export type SeedCreateRedirectMutation = { createCollectionItem: { clientMutationId: string | null } | null };

export type SeedSetUserRoleMutationVariables = Exact<{
  input: SetUserRoleInput;
}>;


export type SeedSetUserRoleMutation = { setUserRole: { clientMutationId: string | null } | null };

export type SeedBanUserMutationVariables = Exact<{
  input: BanUserInput;
}>;


export type SeedBanUserMutation = { banUser: { clientMutationId: string | null } | null };

export type SeedCurrentDraftPublishMutationVariables = Exact<{ [key: string]: never; }>;


export type SeedCurrentDraftPublishMutation = { currentDraftPublish: { result: { rowId: string } | null } | null };

export type SeedSubmitPublishMutationVariables = Exact<{
  input: SubmitPublishInput;
}>;


export type SeedSubmitPublishMutation = { submitPublish: { result: { rowId: string } | null } | null };

export type SeedUpdateVariantSettingsMutationVariables = Exact<{
  input: UpdateDocumentVariantSettingsInput;
}>;


export type SeedUpdateVariantSettingsMutation = { updateDocumentVariantSettings: { clientMutationId: string | null } | null };

export type SeedDeleteDocumentVariantMutationVariables = Exact<{
  input: DeleteDocumentVariantInput;
}>;


export type SeedDeleteDocumentVariantMutation = { deleteDocumentVariant: { clientMutationId: string | null } | null };

export type SeedUnpublishVariantMutationVariables = Exact<{
  input: QueueVariantUnpublishInput;
}>;


export type SeedUnpublishVariantMutation = { queueVariantUnpublish: { clientMutationId: string | null } | null };

export type SeedImportCollectionItemsMutationVariables = Exact<{
  collection: string;
  items: unknown;
}>;


export type SeedImportCollectionItemsMutation = { importCollectionItems: { created: number } | null };

export type SeedListCollectionItemsQueryVariables = Exact<{
  collection: string;
  first: number;
  after?: string | null | undefined;
}>;


export type SeedListCollectionItemsQuery = { collectionItemsList: Array<{ rowId: string, draftTitle: string | null } | null> | null };

export type SeedCreatePageMutationVariables = Exact<{
  input: CreatePageInput;
}>;


export type SeedCreatePageMutation = { createPage: { id: string } | null };

export type SeedAddPageFolderMutationVariables = Exact<{
  input: AddTreeNodeInput;
}>;


export type SeedAddPageFolderMutation = { addTreeNode: { result: { rowId: string } | null } | null };

export type SeedAddSymbolFolderMutationVariables = Exact<{
  input: AddSymbolNodeInput;
}>;


export type SeedAddSymbolFolderMutation = { addSymbolNode: { result: { rowId: string } | null } | null };

export type SeedCreateSymbolMutationVariables = Exact<{
  input: CreateSymbolInput;
}>;


export type SeedCreateSymbolMutation = { createSymbol: { id: string } | null };

export type SeedAddTemplateFolderMutationVariables = Exact<{
  input: AddTemplateNodeInput;
}>;


export type SeedAddTemplateFolderMutation = { addTemplateNode: { result: { rowId: string } | null } | null };

export type SeedCreateTemplateMutationVariables = Exact<{
  input: CreateTemplateInput;
}>;


export type SeedCreateTemplateMutation = { createTemplate: { id: string } | null };

export type SeedCreateDocumentVariantMutationVariables = Exact<{
  input: CreateDocumentVariantInput;
}>;


export type SeedCreateDocumentVariantMutation = { createDocumentVariant: { result: { rowId: string } | null } | null };


export const SeedCreateAvatarUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedCreateAvatarUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateAvatarUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createAvatarUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userAssetId"}},{"kind":"Field","name":{"kind":"Name","value":"method"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"headers"}}]}}]}}]} as unknown as DocumentNode<SeedCreateAvatarUploadMutation, SeedCreateAvatarUploadMutationVariables>;
export const SeedFinalizeAvatarUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedFinalizeAvatarUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"finalizeAvatarUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"userAssetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"image"}}]}}]}}]} as unknown as DocumentNode<SeedFinalizeAvatarUploadMutation, SeedFinalizeAvatarUploadMutationVariables>;
export const SeedAddAssetFolderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedAddAssetFolder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"addAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"EnumValue","value":"folder"}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<SeedAddAssetFolderMutation, SeedAddAssetFolderMutationVariables>;
export const SeedCreateAssetUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedCreateAssetUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateAssetUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createAssetUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"method"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"headers"}}]}}]}}]} as unknown as DocumentNode<SeedCreateAssetUploadMutation, SeedCreateAssetUploadMutationVariables>;
export const SeedFinalizeAssetUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedFinalizeAssetUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"finalizeAssetUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"assetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<SeedFinalizeAssetUploadMutation, SeedFinalizeAssetUploadMutationVariables>;
export const SeedDescribeAssetDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedDescribeAsset"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateAssetMetadataInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateAssetMetadata"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedDescribeAssetMutation, SeedDescribeAssetMutationVariables>;
export const SeedInviteUserDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedInviteUser"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"InvitationInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"inviteUser"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<SeedInviteUserMutation, SeedInviteUserMutationVariables>;
export const SeedUpdateCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedUpdateCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateCollectionItemInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedUpdateCollectionItemMutation, SeedUpdateCollectionItemMutationVariables>;
export const SeedDeleteCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedDeleteCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DeleteCollectionItemInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedDeleteCollectionItemMutation, SeedDeleteCollectionItemMutationVariables>;
export const SeedRestoreCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedRestoreCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RestoreCollectionItemInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedRestoreCollectionItemMutation, SeedRestoreCollectionItemMutationVariables>;
export const SeedDeleteAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedDeleteAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DeleteAssetNodeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedDeleteAssetNodeMutation, SeedDeleteAssetNodeMutationVariables>;
export const SeedRestoreAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedRestoreAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RestoreDeletedAssetNodeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreDeletedAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedRestoreAssetNodeMutation, SeedRestoreAssetNodeMutationVariables>;
export const SeedMoveTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedMoveTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"MoveTreeNodeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"moveTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedMoveTreeNodeMutation, SeedMoveTreeNodeMutationVariables>;
export const SeedRenameTreeNodeSlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedRenameTreeNodeSlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RenameTreeNodeSlugInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"renameTreeNodeSlug"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedRenameTreeNodeSlugMutation, SeedRenameTreeNodeSlugMutationVariables>;
export const SeedRenameTreeNodeNameDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedRenameTreeNodeName"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RenameTreeNodeNameInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"renameTreeNodeName"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedRenameTreeNodeNameMutation, SeedRenameTreeNodeNameMutationVariables>;
export const SeedDeleteTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedDeleteTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DeleteTreeNodeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedDeleteTreeNodeMutation, SeedDeleteTreeNodeMutationVariables>;
export const SeedRestoreTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedRestoreTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"RestoreDeletedTreeNodeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreDeletedTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedRestoreTreeNodeMutation, SeedRestoreTreeNodeMutationVariables>;
export const SeedCreateRedirectDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedCreateRedirect"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"StringValue","value":"redirects","block":false}},{"kind":"ObjectField","name":{"kind":"Name","value":"pData"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedCreateRedirectMutation, SeedCreateRedirectMutationVariables>;
export const SeedSetUserRoleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedSetUserRole"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SetUserRoleInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setUserRole"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedSetUserRoleMutation, SeedSetUserRoleMutationVariables>;
export const SeedBanUserDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedBanUser"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"BanUserInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"banUser"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedBanUserMutation, SeedBanUserMutationVariables>;
export const SeedCurrentDraftPublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedCurrentDraftPublish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"currentDraftPublish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<SeedCurrentDraftPublishMutation, SeedCurrentDraftPublishMutationVariables>;
export const SeedSubmitPublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedSubmitPublish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SubmitPublishInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"submitPublish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<SeedSubmitPublishMutation, SeedSubmitPublishMutationVariables>;
export const SeedUpdateVariantSettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedUpdateVariantSettings"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateDocumentVariantSettingsInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateDocumentVariantSettings"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedUpdateVariantSettingsMutation, SeedUpdateVariantSettingsMutationVariables>;
export const SeedDeleteDocumentVariantDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedDeleteDocumentVariant"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DeleteDocumentVariantInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteDocumentVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedDeleteDocumentVariantMutation, SeedDeleteDocumentVariantMutationVariables>;
export const SeedUnpublishVariantDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedUnpublishVariant"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"QueueVariantUnpublishInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"queueVariantUnpublish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<SeedUnpublishVariantMutation, SeedUnpublishVariantMutationVariables>;
export const SeedImportCollectionItemsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedImportCollectionItems"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"items"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"importCollectionItems"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"collection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"items"},"value":{"kind":"Variable","name":{"kind":"Name","value":"items"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"created"}}]}}]}}]} as unknown as DocumentNode<SeedImportCollectionItemsMutation, SeedImportCollectionItemsMutationVariables>;
export const SeedListCollectionItemsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"SeedListCollectionItems"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"BooleanValue","value":false}},{"kind":"Argument","name":{"kind":"Name","value":"pFirst"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"pAfter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}}]}}]}}]} as unknown as DocumentNode<SeedListCollectionItemsQuery, SeedListCollectionItemsQueryVariables>;
export const SeedCreatePageDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedCreatePage"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreatePageInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createPage"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}}]}}]}}]} as unknown as DocumentNode<SeedCreatePageMutation, SeedCreatePageMutationVariables>;
export const SeedAddPageFolderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedAddPageFolder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AddTreeNodeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"addTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<SeedAddPageFolderMutation, SeedAddPageFolderMutationVariables>;
export const SeedAddSymbolFolderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedAddSymbolFolder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AddSymbolNodeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"addSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<SeedAddSymbolFolderMutation, SeedAddSymbolFolderMutationVariables>;
export const SeedCreateSymbolDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedCreateSymbol"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateSymbolInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createSymbol"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}}]}}]}}]} as unknown as DocumentNode<SeedCreateSymbolMutation, SeedCreateSymbolMutationVariables>;
export const SeedAddTemplateFolderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedAddTemplateFolder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AddTemplateNodeInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"addTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<SeedAddTemplateFolderMutation, SeedAddTemplateFolderMutationVariables>;
export const SeedCreateTemplateDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedCreateTemplate"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateTemplateInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createTemplate"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}}]}}]}}]} as unknown as DocumentNode<SeedCreateTemplateMutation, SeedCreateTemplateMutationVariables>;
export const SeedCreateDocumentVariantDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SeedCreateDocumentVariant"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateDocumentVariantInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createDocumentVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<SeedCreateDocumentVariantMutation, SeedCreateDocumentVariantMutationVariables>;
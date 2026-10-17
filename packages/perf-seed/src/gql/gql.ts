/* eslint-disable */
import * as types from './graphql.js';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  mutation SeedCreateAvatarUpload($input: CreateAvatarUploadInput!) {\n    createAvatarUpload(input: $input) {\n      userAssetId\n      method\n      url\n      headers\n    }\n  }\n": typeof types.SeedCreateAvatarUploadDocument,
    "\n  mutation SeedFinalizeAvatarUpload($id: UUID!) {\n    finalizeAvatarUpload(userAssetId: $id) {\n      image\n    }\n  }\n": typeof types.SeedFinalizeAvatarUploadDocument,
    "\n  mutation SeedAddAssetFolder(\n    $slug: String!\n    $name: String!\n    $parentId: UUID\n    $orderIndex: String!\n  ) {\n    addAssetNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pNodeType: folder\n        pOrderIndex: $orderIndex\n        pName: $name\n      }\n    ) {\n      result {\n        rowId\n      }\n    }\n  }\n": typeof types.SeedAddAssetFolderDocument,
    "\n  mutation SeedCreateAssetUpload($input: CreateAssetUploadInput!) {\n    createAssetUpload(input: $input) {\n      asset {\n        rowId\n      }\n      method\n      url\n      headers\n    }\n  }\n": typeof types.SeedCreateAssetUploadDocument,
    "\n  mutation SeedFinalizeAssetUpload($assetId: UUID!) {\n    finalizeAssetUpload(assetId: $assetId) {\n      asset {\n        rowId\n      }\n    }\n  }\n": typeof types.SeedFinalizeAssetUploadDocument,
    "\n  mutation SeedDescribeAsset($input: UpdateAssetMetadataInput!) {\n    updateAssetMetadata(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedDescribeAssetDocument,
    "\n  mutation SeedInviteUser($input: InvitationInput!) {\n    inviteUser(input: $input) {\n      user {\n        rowId\n      }\n    }\n  }\n": typeof types.SeedInviteUserDocument,
    "\n  mutation SeedUpdateCollectionItem($input: UpdateCollectionItemInput!) {\n    updateCollectionItem(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedUpdateCollectionItemDocument,
    "\n  mutation SeedDeleteCollectionItem($input: DeleteCollectionItemInput!) {\n    deleteCollectionItem(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedDeleteCollectionItemDocument,
    "\n  mutation SeedRestoreCollectionItem($input: RestoreCollectionItemInput!) {\n    restoreCollectionItem(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedRestoreCollectionItemDocument,
    "\n  mutation SeedDeleteAssetNode($input: DeleteAssetNodeInput!) {\n    deleteAssetNode(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedDeleteAssetNodeDocument,
    "\n  mutation SeedRestoreAssetNode($input: RestoreDeletedAssetNodeInput!) {\n    restoreDeletedAssetNode(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedRestoreAssetNodeDocument,
    "\n  mutation SeedMoveTreeNode($input: MoveTreeNodeInput!) {\n    moveTreeNode(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedMoveTreeNodeDocument,
    "\n  mutation SeedRenameTreeNodeSlug($input: RenameTreeNodeSlugInput!) {\n    renameTreeNodeSlug(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedRenameTreeNodeSlugDocument,
    "\n  mutation SeedRenameTreeNodeName($input: RenameTreeNodeNameInput!) {\n    renameTreeNodeName(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedRenameTreeNodeNameDocument,
    "\n  mutation SeedDeleteTreeNode($input: DeleteTreeNodeInput!) {\n    deleteTreeNode(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedDeleteTreeNodeDocument,
    "\n  mutation SeedRestoreTreeNode($input: RestoreDeletedTreeNodeInput!) {\n    restoreDeletedTreeNode(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedRestoreTreeNodeDocument,
    "\n  mutation SeedCreateRedirect($data: JSON!) {\n    createCollectionItem(input: { pCollection: \"redirects\", pData: $data }) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedCreateRedirectDocument,
    "\n  mutation SeedSetUserRole($input: SetUserRoleInput!) {\n    setUserRole(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedSetUserRoleDocument,
    "\n  mutation SeedBanUser($input: BanUserInput!) {\n    banUser(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedBanUserDocument,
    "\n  mutation SeedCurrentDraftPublish {\n    currentDraftPublish(input: {}) {\n      result {\n        rowId\n      }\n    }\n  }\n": typeof types.SeedCurrentDraftPublishDocument,
    "\n  mutation SeedSubmitPublish($input: SubmitPublishInput!) {\n    submitPublish(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": typeof types.SeedSubmitPublishDocument,
    "\n  mutation SeedUpdateVariantSettings(\n    $input: UpdateDocumentVariantSettingsInput!\n  ) {\n    updateDocumentVariantSettings(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedUpdateVariantSettingsDocument,
    "\n  mutation SeedDeleteDocumentVariant($input: DeleteDocumentVariantInput!) {\n    deleteDocumentVariant(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedDeleteDocumentVariantDocument,
    "\n  mutation SeedUnpublishVariant($input: QueueVariantUnpublishInput!) {\n    queueVariantUnpublish(input: $input) {\n      clientMutationId\n    }\n  }\n": typeof types.SeedUnpublishVariantDocument,
    "\n  mutation SeedImportCollectionItems($collection: String!, $items: JSON!) {\n    importCollectionItems(input: { pCollection: $collection, pItems: $items }) {\n      result\n    }\n  }\n": typeof types.SeedImportCollectionItemsDocument,
    "\n  query SeedListCollectionItems(\n    $collection: String!\n    $first: Int!\n    $after: UUID\n  ) {\n    collectionItemsList(\n      pCollection: $collection\n      pPublished: false\n      pFirst: $first\n      pAfter: $after\n    ) {\n      rowId\n      draftTitle\n    }\n  }\n": typeof types.SeedListCollectionItemsDocument,
    "\n  mutation SeedCreatePage($input: CreatePageWithDocumentInput!) {\n    createPageWithDocument(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": typeof types.SeedCreatePageDocument,
    "\n  mutation SeedAddPageFolder($input: AddTreeNodeInput!) {\n    addTreeNode(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": typeof types.SeedAddPageFolderDocument,
    "\n  mutation SeedAddSymbolFolder($input: AddSymbolNodeInput!) {\n    addSymbolNode(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": typeof types.SeedAddSymbolFolderDocument,
    "\n  mutation SeedCreateSymbol($input: CreateSymbolWithDocumentInput!) {\n    createSymbolWithDocument(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": typeof types.SeedCreateSymbolDocument,
    "\n  mutation SeedAddTemplateFolder($input: AddTemplateNodeInput!) {\n    addTemplateNode(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": typeof types.SeedAddTemplateFolderDocument,
    "\n  mutation SeedCreateTemplate($input: CreateTemplateWithDocumentInput!) {\n    createTemplateWithDocument(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": typeof types.SeedCreateTemplateDocument,
    "\n  mutation SeedCreateDocumentVariant($input: CreateDocumentVariantInput!) {\n    createDocumentVariant(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": typeof types.SeedCreateDocumentVariantDocument,
};
const documents: Documents = {
    "\n  mutation SeedCreateAvatarUpload($input: CreateAvatarUploadInput!) {\n    createAvatarUpload(input: $input) {\n      userAssetId\n      method\n      url\n      headers\n    }\n  }\n": types.SeedCreateAvatarUploadDocument,
    "\n  mutation SeedFinalizeAvatarUpload($id: UUID!) {\n    finalizeAvatarUpload(userAssetId: $id) {\n      image\n    }\n  }\n": types.SeedFinalizeAvatarUploadDocument,
    "\n  mutation SeedAddAssetFolder(\n    $slug: String!\n    $name: String!\n    $parentId: UUID\n    $orderIndex: String!\n  ) {\n    addAssetNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pNodeType: folder\n        pOrderIndex: $orderIndex\n        pName: $name\n      }\n    ) {\n      result {\n        rowId\n      }\n    }\n  }\n": types.SeedAddAssetFolderDocument,
    "\n  mutation SeedCreateAssetUpload($input: CreateAssetUploadInput!) {\n    createAssetUpload(input: $input) {\n      asset {\n        rowId\n      }\n      method\n      url\n      headers\n    }\n  }\n": types.SeedCreateAssetUploadDocument,
    "\n  mutation SeedFinalizeAssetUpload($assetId: UUID!) {\n    finalizeAssetUpload(assetId: $assetId) {\n      asset {\n        rowId\n      }\n    }\n  }\n": types.SeedFinalizeAssetUploadDocument,
    "\n  mutation SeedDescribeAsset($input: UpdateAssetMetadataInput!) {\n    updateAssetMetadata(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedDescribeAssetDocument,
    "\n  mutation SeedInviteUser($input: InvitationInput!) {\n    inviteUser(input: $input) {\n      user {\n        rowId\n      }\n    }\n  }\n": types.SeedInviteUserDocument,
    "\n  mutation SeedUpdateCollectionItem($input: UpdateCollectionItemInput!) {\n    updateCollectionItem(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedUpdateCollectionItemDocument,
    "\n  mutation SeedDeleteCollectionItem($input: DeleteCollectionItemInput!) {\n    deleteCollectionItem(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedDeleteCollectionItemDocument,
    "\n  mutation SeedRestoreCollectionItem($input: RestoreCollectionItemInput!) {\n    restoreCollectionItem(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedRestoreCollectionItemDocument,
    "\n  mutation SeedDeleteAssetNode($input: DeleteAssetNodeInput!) {\n    deleteAssetNode(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedDeleteAssetNodeDocument,
    "\n  mutation SeedRestoreAssetNode($input: RestoreDeletedAssetNodeInput!) {\n    restoreDeletedAssetNode(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedRestoreAssetNodeDocument,
    "\n  mutation SeedMoveTreeNode($input: MoveTreeNodeInput!) {\n    moveTreeNode(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedMoveTreeNodeDocument,
    "\n  mutation SeedRenameTreeNodeSlug($input: RenameTreeNodeSlugInput!) {\n    renameTreeNodeSlug(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedRenameTreeNodeSlugDocument,
    "\n  mutation SeedRenameTreeNodeName($input: RenameTreeNodeNameInput!) {\n    renameTreeNodeName(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedRenameTreeNodeNameDocument,
    "\n  mutation SeedDeleteTreeNode($input: DeleteTreeNodeInput!) {\n    deleteTreeNode(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedDeleteTreeNodeDocument,
    "\n  mutation SeedRestoreTreeNode($input: RestoreDeletedTreeNodeInput!) {\n    restoreDeletedTreeNode(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedRestoreTreeNodeDocument,
    "\n  mutation SeedCreateRedirect($data: JSON!) {\n    createCollectionItem(input: { pCollection: \"redirects\", pData: $data }) {\n      clientMutationId\n    }\n  }\n": types.SeedCreateRedirectDocument,
    "\n  mutation SeedSetUserRole($input: SetUserRoleInput!) {\n    setUserRole(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedSetUserRoleDocument,
    "\n  mutation SeedBanUser($input: BanUserInput!) {\n    banUser(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedBanUserDocument,
    "\n  mutation SeedCurrentDraftPublish {\n    currentDraftPublish(input: {}) {\n      result {\n        rowId\n      }\n    }\n  }\n": types.SeedCurrentDraftPublishDocument,
    "\n  mutation SeedSubmitPublish($input: SubmitPublishInput!) {\n    submitPublish(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": types.SeedSubmitPublishDocument,
    "\n  mutation SeedUpdateVariantSettings(\n    $input: UpdateDocumentVariantSettingsInput!\n  ) {\n    updateDocumentVariantSettings(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedUpdateVariantSettingsDocument,
    "\n  mutation SeedDeleteDocumentVariant($input: DeleteDocumentVariantInput!) {\n    deleteDocumentVariant(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedDeleteDocumentVariantDocument,
    "\n  mutation SeedUnpublishVariant($input: QueueVariantUnpublishInput!) {\n    queueVariantUnpublish(input: $input) {\n      clientMutationId\n    }\n  }\n": types.SeedUnpublishVariantDocument,
    "\n  mutation SeedImportCollectionItems($collection: String!, $items: JSON!) {\n    importCollectionItems(input: { pCollection: $collection, pItems: $items }) {\n      result\n    }\n  }\n": types.SeedImportCollectionItemsDocument,
    "\n  query SeedListCollectionItems(\n    $collection: String!\n    $first: Int!\n    $after: UUID\n  ) {\n    collectionItemsList(\n      pCollection: $collection\n      pPublished: false\n      pFirst: $first\n      pAfter: $after\n    ) {\n      rowId\n      draftTitle\n    }\n  }\n": types.SeedListCollectionItemsDocument,
    "\n  mutation SeedCreatePage($input: CreatePageWithDocumentInput!) {\n    createPageWithDocument(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": types.SeedCreatePageDocument,
    "\n  mutation SeedAddPageFolder($input: AddTreeNodeInput!) {\n    addTreeNode(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": types.SeedAddPageFolderDocument,
    "\n  mutation SeedAddSymbolFolder($input: AddSymbolNodeInput!) {\n    addSymbolNode(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": types.SeedAddSymbolFolderDocument,
    "\n  mutation SeedCreateSymbol($input: CreateSymbolWithDocumentInput!) {\n    createSymbolWithDocument(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": types.SeedCreateSymbolDocument,
    "\n  mutation SeedAddTemplateFolder($input: AddTemplateNodeInput!) {\n    addTemplateNode(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": types.SeedAddTemplateFolderDocument,
    "\n  mutation SeedCreateTemplate($input: CreateTemplateWithDocumentInput!) {\n    createTemplateWithDocument(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": types.SeedCreateTemplateDocument,
    "\n  mutation SeedCreateDocumentVariant($input: CreateDocumentVariantInput!) {\n    createDocumentVariant(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n": types.SeedCreateDocumentVariantDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedCreateAvatarUpload($input: CreateAvatarUploadInput!) {\n    createAvatarUpload(input: $input) {\n      userAssetId\n      method\n      url\n      headers\n    }\n  }\n"): (typeof documents)["\n  mutation SeedCreateAvatarUpload($input: CreateAvatarUploadInput!) {\n    createAvatarUpload(input: $input) {\n      userAssetId\n      method\n      url\n      headers\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedFinalizeAvatarUpload($id: UUID!) {\n    finalizeAvatarUpload(userAssetId: $id) {\n      image\n    }\n  }\n"): (typeof documents)["\n  mutation SeedFinalizeAvatarUpload($id: UUID!) {\n    finalizeAvatarUpload(userAssetId: $id) {\n      image\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedAddAssetFolder(\n    $slug: String!\n    $name: String!\n    $parentId: UUID\n    $orderIndex: String!\n  ) {\n    addAssetNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pNodeType: folder\n        pOrderIndex: $orderIndex\n        pName: $name\n      }\n    ) {\n      result {\n        rowId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SeedAddAssetFolder(\n    $slug: String!\n    $name: String!\n    $parentId: UUID\n    $orderIndex: String!\n  ) {\n    addAssetNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pNodeType: folder\n        pOrderIndex: $orderIndex\n        pName: $name\n      }\n    ) {\n      result {\n        rowId\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedCreateAssetUpload($input: CreateAssetUploadInput!) {\n    createAssetUpload(input: $input) {\n      asset {\n        rowId\n      }\n      method\n      url\n      headers\n    }\n  }\n"): (typeof documents)["\n  mutation SeedCreateAssetUpload($input: CreateAssetUploadInput!) {\n    createAssetUpload(input: $input) {\n      asset {\n        rowId\n      }\n      method\n      url\n      headers\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedFinalizeAssetUpload($assetId: UUID!) {\n    finalizeAssetUpload(assetId: $assetId) {\n      asset {\n        rowId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SeedFinalizeAssetUpload($assetId: UUID!) {\n    finalizeAssetUpload(assetId: $assetId) {\n      asset {\n        rowId\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedDescribeAsset($input: UpdateAssetMetadataInput!) {\n    updateAssetMetadata(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedDescribeAsset($input: UpdateAssetMetadataInput!) {\n    updateAssetMetadata(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedInviteUser($input: InvitationInput!) {\n    inviteUser(input: $input) {\n      user {\n        rowId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SeedInviteUser($input: InvitationInput!) {\n    inviteUser(input: $input) {\n      user {\n        rowId\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedUpdateCollectionItem($input: UpdateCollectionItemInput!) {\n    updateCollectionItem(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedUpdateCollectionItem($input: UpdateCollectionItemInput!) {\n    updateCollectionItem(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedDeleteCollectionItem($input: DeleteCollectionItemInput!) {\n    deleteCollectionItem(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedDeleteCollectionItem($input: DeleteCollectionItemInput!) {\n    deleteCollectionItem(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedRestoreCollectionItem($input: RestoreCollectionItemInput!) {\n    restoreCollectionItem(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedRestoreCollectionItem($input: RestoreCollectionItemInput!) {\n    restoreCollectionItem(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedDeleteAssetNode($input: DeleteAssetNodeInput!) {\n    deleteAssetNode(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedDeleteAssetNode($input: DeleteAssetNodeInput!) {\n    deleteAssetNode(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedRestoreAssetNode($input: RestoreDeletedAssetNodeInput!) {\n    restoreDeletedAssetNode(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedRestoreAssetNode($input: RestoreDeletedAssetNodeInput!) {\n    restoreDeletedAssetNode(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedMoveTreeNode($input: MoveTreeNodeInput!) {\n    moveTreeNode(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedMoveTreeNode($input: MoveTreeNodeInput!) {\n    moveTreeNode(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedRenameTreeNodeSlug($input: RenameTreeNodeSlugInput!) {\n    renameTreeNodeSlug(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedRenameTreeNodeSlug($input: RenameTreeNodeSlugInput!) {\n    renameTreeNodeSlug(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedRenameTreeNodeName($input: RenameTreeNodeNameInput!) {\n    renameTreeNodeName(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedRenameTreeNodeName($input: RenameTreeNodeNameInput!) {\n    renameTreeNodeName(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedDeleteTreeNode($input: DeleteTreeNodeInput!) {\n    deleteTreeNode(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedDeleteTreeNode($input: DeleteTreeNodeInput!) {\n    deleteTreeNode(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedRestoreTreeNode($input: RestoreDeletedTreeNodeInput!) {\n    restoreDeletedTreeNode(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedRestoreTreeNode($input: RestoreDeletedTreeNodeInput!) {\n    restoreDeletedTreeNode(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedCreateRedirect($data: JSON!) {\n    createCollectionItem(input: { pCollection: \"redirects\", pData: $data }) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedCreateRedirect($data: JSON!) {\n    createCollectionItem(input: { pCollection: \"redirects\", pData: $data }) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedSetUserRole($input: SetUserRoleInput!) {\n    setUserRole(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedSetUserRole($input: SetUserRoleInput!) {\n    setUserRole(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedBanUser($input: BanUserInput!) {\n    banUser(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedBanUser($input: BanUserInput!) {\n    banUser(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedCurrentDraftPublish {\n    currentDraftPublish(input: {}) {\n      result {\n        rowId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SeedCurrentDraftPublish {\n    currentDraftPublish(input: {}) {\n      result {\n        rowId\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedSubmitPublish($input: SubmitPublishInput!) {\n    submitPublish(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SeedSubmitPublish($input: SubmitPublishInput!) {\n    submitPublish(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedUpdateVariantSettings(\n    $input: UpdateDocumentVariantSettingsInput!\n  ) {\n    updateDocumentVariantSettings(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedUpdateVariantSettings(\n    $input: UpdateDocumentVariantSettingsInput!\n  ) {\n    updateDocumentVariantSettings(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedDeleteDocumentVariant($input: DeleteDocumentVariantInput!) {\n    deleteDocumentVariant(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedDeleteDocumentVariant($input: DeleteDocumentVariantInput!) {\n    deleteDocumentVariant(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedUnpublishVariant($input: QueueVariantUnpublishInput!) {\n    queueVariantUnpublish(input: $input) {\n      clientMutationId\n    }\n  }\n"): (typeof documents)["\n  mutation SeedUnpublishVariant($input: QueueVariantUnpublishInput!) {\n    queueVariantUnpublish(input: $input) {\n      clientMutationId\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedImportCollectionItems($collection: String!, $items: JSON!) {\n    importCollectionItems(input: { pCollection: $collection, pItems: $items }) {\n      result\n    }\n  }\n"): (typeof documents)["\n  mutation SeedImportCollectionItems($collection: String!, $items: JSON!) {\n    importCollectionItems(input: { pCollection: $collection, pItems: $items }) {\n      result\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query SeedListCollectionItems(\n    $collection: String!\n    $first: Int!\n    $after: UUID\n  ) {\n    collectionItemsList(\n      pCollection: $collection\n      pPublished: false\n      pFirst: $first\n      pAfter: $after\n    ) {\n      rowId\n      draftTitle\n    }\n  }\n"): (typeof documents)["\n  query SeedListCollectionItems(\n    $collection: String!\n    $first: Int!\n    $after: UUID\n  ) {\n    collectionItemsList(\n      pCollection: $collection\n      pPublished: false\n      pFirst: $first\n      pAfter: $after\n    ) {\n      rowId\n      draftTitle\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedCreatePage($input: CreatePageWithDocumentInput!) {\n    createPageWithDocument(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SeedCreatePage($input: CreatePageWithDocumentInput!) {\n    createPageWithDocument(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedAddPageFolder($input: AddTreeNodeInput!) {\n    addTreeNode(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SeedAddPageFolder($input: AddTreeNodeInput!) {\n    addTreeNode(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedAddSymbolFolder($input: AddSymbolNodeInput!) {\n    addSymbolNode(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SeedAddSymbolFolder($input: AddSymbolNodeInput!) {\n    addSymbolNode(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedCreateSymbol($input: CreateSymbolWithDocumentInput!) {\n    createSymbolWithDocument(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SeedCreateSymbol($input: CreateSymbolWithDocumentInput!) {\n    createSymbolWithDocument(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedAddTemplateFolder($input: AddTemplateNodeInput!) {\n    addTemplateNode(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SeedAddTemplateFolder($input: AddTemplateNodeInput!) {\n    addTemplateNode(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedCreateTemplate($input: CreateTemplateWithDocumentInput!) {\n    createTemplateWithDocument(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SeedCreateTemplate($input: CreateTemplateWithDocumentInput!) {\n    createTemplateWithDocument(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SeedCreateDocumentVariant($input: CreateDocumentVariantInput!) {\n    createDocumentVariant(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation SeedCreateDocumentVariant($input: CreateDocumentVariantInput!) {\n    createDocumentVariant(input: $input) {\n      result {\n        rowId\n      }\n    }\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;
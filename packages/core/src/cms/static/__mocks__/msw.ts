import { graphql, type GraphQLResponseResolver, type GraphQLSubscriptionHandlerOptions, type GraphQLSubscriptionResolver } from 'msw/graphql'
import type { RequestHandlerOptions } from 'msw'

import * as Gql from '#gql/graphql.js'
import type { Unmasked } from './unmasked.js'

const blocks = graphql.link('/api/graphql')

export type ManagedUserRowFragment = Unmasked<Gql.ManagedUserRowFragment>

export type AdminUsersQuery = Unmasked<Gql.AdminUsersQuery>
export type AdminUsersQueryVariables = Gql.AdminUsersQueryVariables

export const mockAdminUsersQueryBlocks = (
  resolver: GraphQLResponseResolver<AdminUsersQuery, AdminUsersQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AdminUsersQuery, AdminUsersQueryVariables>(Gql.AdminUsersDocument, resolver, options)

export type InviteUserMutation = Unmasked<Gql.InviteUserMutation>
export type InviteUserMutationVariables = Gql.InviteUserMutationVariables

export const mockInviteUserMutationBlocks = (
  resolver: GraphQLResponseResolver<InviteUserMutation, InviteUserMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<InviteUserMutation, InviteUserMutationVariables>(Gql.InviteUserDocument, resolver, options)

export type ResendInviteMutation = Unmasked<Gql.ResendInviteMutation>
export type ResendInviteMutationVariables = Gql.ResendInviteMutationVariables

export const mockResendInviteMutationBlocks = (
  resolver: GraphQLResponseResolver<ResendInviteMutation, ResendInviteMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ResendInviteMutation, ResendInviteMutationVariables>(Gql.ResendInviteDocument, resolver, options)

export type RevokeInviteMutation = Unmasked<Gql.RevokeInviteMutation>
export type RevokeInviteMutationVariables = Gql.RevokeInviteMutationVariables

export const mockRevokeInviteMutationBlocks = (
  resolver: GraphQLResponseResolver<RevokeInviteMutation, RevokeInviteMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RevokeInviteMutation, RevokeInviteMutationVariables>(Gql.RevokeInviteDocument, resolver, options)

export type SetUserRoleMutation = Unmasked<Gql.SetUserRoleMutation>
export type SetUserRoleMutationVariables = Gql.SetUserRoleMutationVariables

export const mockSetUserRoleMutationBlocks = (
  resolver: GraphQLResponseResolver<SetUserRoleMutation, SetUserRoleMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<SetUserRoleMutation, SetUserRoleMutationVariables>(Gql.SetUserRoleDocument, resolver, options)

export type BanUserMutation = Unmasked<Gql.BanUserMutation>
export type BanUserMutationVariables = Gql.BanUserMutationVariables

export const mockBanUserMutationBlocks = (
  resolver: GraphQLResponseResolver<BanUserMutation, BanUserMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<BanUserMutation, BanUserMutationVariables>(Gql.BanUserDocument, resolver, options)

export type UnbanUserMutation = Unmasked<Gql.UnbanUserMutation>
export type UnbanUserMutationVariables = Gql.UnbanUserMutationVariables

export const mockUnbanUserMutationBlocks = (
  resolver: GraphQLResponseResolver<UnbanUserMutation, UnbanUserMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<UnbanUserMutation, UnbanUserMutationVariables>(Gql.UnbanUserDocument, resolver, options)

export type RevokeUserSessionsMutation = Unmasked<Gql.RevokeUserSessionsMutation>
export type RevokeUserSessionsMutationVariables = Gql.RevokeUserSessionsMutationVariables

export const mockRevokeUserSessionsMutationBlocks = (
  resolver: GraphQLResponseResolver<RevokeUserSessionsMutation, RevokeUserSessionsMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RevokeUserSessionsMutation, RevokeUserSessionsMutationVariables>(Gql.RevokeUserSessionsDocument, resolver, options)

export type DeleteUserMutation = Unmasked<Gql.DeleteUserMutation>
export type DeleteUserMutationVariables = Gql.DeleteUserMutationVariables

export const mockDeleteUserMutationBlocks = (
  resolver: GraphQLResponseResolver<DeleteUserMutation, DeleteUserMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<DeleteUserMutation, DeleteUserMutationVariables>(Gql.DeleteUserDocument, resolver, options)

export type IdentityProviderRowFragment = Unmasked<Gql.IdentityProviderRowFragment>

export type AdminIdentityProvidersQuery = Unmasked<Gql.AdminIdentityProvidersQuery>
export type AdminIdentityProvidersQueryVariables = Gql.AdminIdentityProvidersQueryVariables

export const mockAdminIdentityProvidersQueryBlocks = (
  resolver: GraphQLResponseResolver<AdminIdentityProvidersQuery, AdminIdentityProvidersQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AdminIdentityProvidersQuery, AdminIdentityProvidersQueryVariables>(Gql.AdminIdentityProvidersDocument, resolver, options)

export type CreateIdentityProviderMutation = Unmasked<Gql.CreateIdentityProviderMutation>
export type CreateIdentityProviderMutationVariables = Gql.CreateIdentityProviderMutationVariables

export const mockCreateIdentityProviderMutationBlocks = (
  resolver: GraphQLResponseResolver<CreateIdentityProviderMutation, CreateIdentityProviderMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<CreateIdentityProviderMutation, CreateIdentityProviderMutationVariables>(Gql.CreateIdentityProviderDocument, resolver, options)

export type UpdateIdentityProviderMutation = Unmasked<Gql.UpdateIdentityProviderMutation>
export type UpdateIdentityProviderMutationVariables = Gql.UpdateIdentityProviderMutationVariables

export const mockUpdateIdentityProviderMutationBlocks = (
  resolver: GraphQLResponseResolver<UpdateIdentityProviderMutation, UpdateIdentityProviderMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<UpdateIdentityProviderMutation, UpdateIdentityProviderMutationVariables>(Gql.UpdateIdentityProviderDocument, resolver, options)

export type SetIdentityProviderEnabledMutation = Unmasked<Gql.SetIdentityProviderEnabledMutation>
export type SetIdentityProviderEnabledMutationVariables = Gql.SetIdentityProviderEnabledMutationVariables

export const mockSetIdentityProviderEnabledMutationBlocks = (
  resolver: GraphQLResponseResolver<SetIdentityProviderEnabledMutation, SetIdentityProviderEnabledMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<SetIdentityProviderEnabledMutation, SetIdentityProviderEnabledMutationVariables>(Gql.SetIdentityProviderEnabledDocument, resolver, options)

export type DeleteIdentityProviderMutation = Unmasked<Gql.DeleteIdentityProviderMutation>
export type DeleteIdentityProviderMutationVariables = Gql.DeleteIdentityProviderMutationVariables

export const mockDeleteIdentityProviderMutationBlocks = (
  resolver: GraphQLResponseResolver<DeleteIdentityProviderMutation, DeleteIdentityProviderMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<DeleteIdentityProviderMutation, DeleteIdentityProviderMutationVariables>(Gql.DeleteIdentityProviderDocument, resolver, options)

export type OauthClientRowFragment = Unmasked<Gql.OauthClientRowFragment>

export type AdminOauthClientsQuery = Unmasked<Gql.AdminOauthClientsQuery>
export type AdminOauthClientsQueryVariables = Gql.AdminOauthClientsQueryVariables

export const mockAdminOauthClientsQueryBlocks = (
  resolver: GraphQLResponseResolver<AdminOauthClientsQuery, AdminOauthClientsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AdminOauthClientsQuery, AdminOauthClientsQueryVariables>(Gql.AdminOauthClientsDocument, resolver, options)

export type CreateOauthClientMutation = Unmasked<Gql.CreateOauthClientMutation>
export type CreateOauthClientMutationVariables = Gql.CreateOauthClientMutationVariables

export const mockCreateOauthClientMutationBlocks = (
  resolver: GraphQLResponseResolver<CreateOauthClientMutation, CreateOauthClientMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<CreateOauthClientMutation, CreateOauthClientMutationVariables>(Gql.CreateOauthClientDocument, resolver, options)

export type UpdateOauthClientMutation = Unmasked<Gql.UpdateOauthClientMutation>
export type UpdateOauthClientMutationVariables = Gql.UpdateOauthClientMutationVariables

export const mockUpdateOauthClientMutationBlocks = (
  resolver: GraphQLResponseResolver<UpdateOauthClientMutation, UpdateOauthClientMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<UpdateOauthClientMutation, UpdateOauthClientMutationVariables>(Gql.UpdateOauthClientDocument, resolver, options)

export type RotateClientSecretMutation = Unmasked<Gql.RotateClientSecretMutation>
export type RotateClientSecretMutationVariables = Gql.RotateClientSecretMutationVariables

export const mockRotateClientSecretMutationBlocks = (
  resolver: GraphQLResponseResolver<RotateClientSecretMutation, RotateClientSecretMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RotateClientSecretMutation, RotateClientSecretMutationVariables>(Gql.RotateClientSecretDocument, resolver, options)

export type SetOauthClientDisabledMutation = Unmasked<Gql.SetOauthClientDisabledMutation>
export type SetOauthClientDisabledMutationVariables = Gql.SetOauthClientDisabledMutationVariables

export const mockSetOauthClientDisabledMutationBlocks = (
  resolver: GraphQLResponseResolver<SetOauthClientDisabledMutation, SetOauthClientDisabledMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<SetOauthClientDisabledMutation, SetOauthClientDisabledMutationVariables>(Gql.SetOauthClientDisabledDocument, resolver, options)

export type DeleteOauthClientMutation = Unmasked<Gql.DeleteOauthClientMutation>
export type DeleteOauthClientMutationVariables = Gql.DeleteOauthClientMutationVariables

export const mockDeleteOauthClientMutationBlocks = (
  resolver: GraphQLResponseResolver<DeleteOauthClientMutation, DeleteOauthClientMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<DeleteOauthClientMutation, DeleteOauthClientMutationVariables>(Gql.DeleteOauthClientDocument, resolver, options)

export type AuthSettingsRowFragment = Unmasked<Gql.AuthSettingsRowFragment>

export type AdminAuthSettingsQuery = Unmasked<Gql.AdminAuthSettingsQuery>
export type AdminAuthSettingsQueryVariables = Gql.AdminAuthSettingsQueryVariables

export const mockAdminAuthSettingsQueryBlocks = (
  resolver: GraphQLResponseResolver<AdminAuthSettingsQuery, AdminAuthSettingsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AdminAuthSettingsQuery, AdminAuthSettingsQueryVariables>(Gql.AdminAuthSettingsDocument, resolver, options)

export type UpdateAuthSettingsMutation = Unmasked<Gql.UpdateAuthSettingsMutation>
export type UpdateAuthSettingsMutationVariables = Gql.UpdateAuthSettingsMutationVariables

export const mockUpdateAuthSettingsMutationBlocks = (
  resolver: GraphQLResponseResolver<UpdateAuthSettingsMutation, UpdateAuthSettingsMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<UpdateAuthSettingsMutation, UpdateAuthSettingsMutationVariables>(Gql.UpdateAuthSettingsDocument, resolver, options)

export type AuditEventRowFragment = Unmasked<Gql.AuditEventRowFragment>

export type AdminAuditEventsQuery = Unmasked<Gql.AdminAuditEventsQuery>
export type AdminAuditEventsQueryVariables = Gql.AdminAuditEventsQueryVariables

export const mockAdminAuditEventsQueryBlocks = (
  resolver: GraphQLResponseResolver<AdminAuditEventsQuery, AdminAuditEventsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AdminAuditEventsQuery, AdminAuditEventsQueryVariables>(Gql.AdminAuditEventsDocument, resolver, options)

export type AdminAuditEventsCountQuery = Unmasked<Gql.AdminAuditEventsCountQuery>
export type AdminAuditEventsCountQueryVariables = Gql.AdminAuditEventsCountQueryVariables

export const mockAdminAuditEventsCountQueryBlocks = (
  resolver: GraphQLResponseResolver<AdminAuditEventsCountQuery, AdminAuditEventsCountQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AdminAuditEventsCountQuery, AdminAuditEventsCountQueryVariables>(Gql.AdminAuditEventsCountDocument, resolver, options)

export type AdminActorOptionsQuery = Unmasked<Gql.AdminActorOptionsQuery>
export type AdminActorOptionsQueryVariables = Gql.AdminActorOptionsQueryVariables

export const mockAdminActorOptionsQueryBlocks = (
  resolver: GraphQLResponseResolver<AdminActorOptionsQuery, AdminActorOptionsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AdminActorOptionsQuery, AdminActorOptionsQueryVariables>(Gql.AdminActorOptionsDocument, resolver, options)

export type AuditPublishChangeOptionFragment = Unmasked<Gql.AuditPublishChangeOptionFragment>

export type AuditPublishDetailQuery = Unmasked<Gql.AuditPublishDetailQuery>
export type AuditPublishDetailQueryVariables = Gql.AuditPublishDetailQueryVariables

export const mockAuditPublishDetailQueryBlocks = (
  resolver: GraphQLResponseResolver<AuditPublishDetailQuery, AuditPublishDetailQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AuditPublishDetailQuery, AuditPublishDetailQueryVariables>(Gql.AuditPublishDetailDocument, resolver, options)

export type AuditPublishChangeOptionsQuery = Unmasked<Gql.AuditPublishChangeOptionsQuery>
export type AuditPublishChangeOptionsQueryVariables = Gql.AuditPublishChangeOptionsQueryVariables

export const mockAuditPublishChangeOptionsQueryBlocks = (
  resolver: GraphQLResponseResolver<AuditPublishChangeOptionsQuery, AuditPublishChangeOptionsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AuditPublishChangeOptionsQuery, AuditPublishChangeOptionsQueryVariables>(Gql.AuditPublishChangeOptionsDocument, resolver, options)

export type AuditPublishChangeDiffQuery = Unmasked<Gql.AuditPublishChangeDiffQuery>
export type AuditPublishChangeDiffQueryVariables = Gql.AuditPublishChangeDiffQueryVariables

export const mockAuditPublishChangeDiffQueryBlocks = (
  resolver: GraphQLResponseResolver<AuditPublishChangeDiffQuery, AuditPublishChangeDiffQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AuditPublishChangeDiffQuery, AuditPublishChangeDiffQueryVariables>(Gql.AuditPublishChangeDiffDocument, resolver, options)

export type PublicLoginOptionsQuery = Unmasked<Gql.PublicLoginOptionsQuery>
export type PublicLoginOptionsQueryVariables = Gql.PublicLoginOptionsQueryVariables

export const mockPublicLoginOptionsQueryBlocks = (
  resolver: GraphQLResponseResolver<PublicLoginOptionsQuery, PublicLoginOptionsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<PublicLoginOptionsQuery, PublicLoginOptionsQueryVariables>(Gql.PublicLoginOptionsDocument, resolver, options)

export type AuthorizedAppsQuery = Unmasked<Gql.AuthorizedAppsQuery>
export type AuthorizedAppsQueryVariables = Gql.AuthorizedAppsQueryVariables

export const mockAuthorizedAppsQueryBlocks = (
  resolver: GraphQLResponseResolver<AuthorizedAppsQuery, AuthorizedAppsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AuthorizedAppsQuery, AuthorizedAppsQueryVariables>(Gql.AuthorizedAppsDocument, resolver, options)

export type RevokeAppAccessMutation = Unmasked<Gql.RevokeAppAccessMutation>
export type RevokeAppAccessMutationVariables = Gql.RevokeAppAccessMutationVariables

export const mockRevokeAppAccessMutationBlocks = (
  resolver: GraphQLResponseResolver<RevokeAppAccessMutation, RevokeAppAccessMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RevokeAppAccessMutation, RevokeAppAccessMutationVariables>(Gql.RevokeAppAccessDocument, resolver, options)

export type AvatarUploadConfigQuery = Unmasked<Gql.AvatarUploadConfigQuery>
export type AvatarUploadConfigQueryVariables = Gql.AvatarUploadConfigQueryVariables

export const mockAvatarUploadConfigQueryBlocks = (
  resolver: GraphQLResponseResolver<AvatarUploadConfigQuery, AvatarUploadConfigQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AvatarUploadConfigQuery, AvatarUploadConfigQueryVariables>(Gql.AvatarUploadConfigDocument, resolver, options)

export type CreateAvatarUploadMutation = Unmasked<Gql.CreateAvatarUploadMutation>
export type CreateAvatarUploadMutationVariables = Gql.CreateAvatarUploadMutationVariables

export const mockCreateAvatarUploadMutationBlocks = (
  resolver: GraphQLResponseResolver<CreateAvatarUploadMutation, CreateAvatarUploadMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<CreateAvatarUploadMutation, CreateAvatarUploadMutationVariables>(Gql.CreateAvatarUploadDocument, resolver, options)

export type FinalizeAvatarUploadMutation = Unmasked<Gql.FinalizeAvatarUploadMutation>
export type FinalizeAvatarUploadMutationVariables = Gql.FinalizeAvatarUploadMutationVariables

export const mockFinalizeAvatarUploadMutationBlocks = (
  resolver: GraphQLResponseResolver<FinalizeAvatarUploadMutation, FinalizeAvatarUploadMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<FinalizeAvatarUploadMutation, FinalizeAvatarUploadMutationVariables>(Gql.FinalizeAvatarUploadDocument, resolver, options)

export type RemoveAvatarMutation = Unmasked<Gql.RemoveAvatarMutation>
export type RemoveAvatarMutationVariables = Gql.RemoveAvatarMutationVariables

export const mockRemoveAvatarMutationBlocks = (
  resolver: GraphQLResponseResolver<RemoveAvatarMutation, RemoveAvatarMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RemoveAvatarMutation, RemoveAvatarMutationVariables>(Gql.RemoveAvatarDocument, resolver, options)

export type AssetTreeRowFragment = Unmasked<Gql.AssetTreeRowFragment>

export type FetchAssetFolderSubtreeQuery = Unmasked<Gql.FetchAssetFolderSubtreeQuery>
export type FetchAssetFolderSubtreeQueryVariables = Gql.FetchAssetFolderSubtreeQueryVariables

export const mockFetchAssetFolderSubtreeQueryBlocks = (
  resolver: GraphQLResponseResolver<FetchAssetFolderSubtreeQuery, FetchAssetFolderSubtreeQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<FetchAssetFolderSubtreeQuery, FetchAssetFolderSubtreeQueryVariables>(Gql.FetchAssetFolderSubtreeDocument, resolver, options)

export type AddAssetNodeMutation = Unmasked<Gql.AddAssetNodeMutation>
export type AddAssetNodeMutationVariables = Gql.AddAssetNodeMutationVariables

export const mockAddAssetNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<AddAssetNodeMutation, AddAssetNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<AddAssetNodeMutation, AddAssetNodeMutationVariables>(Gql.AddAssetNodeDocument, resolver, options)

export type AddAssetFolderMutation = Unmasked<Gql.AddAssetFolderMutation>
export type AddAssetFolderMutationVariables = Gql.AddAssetFolderMutationVariables

export const mockAddAssetFolderMutationBlocks = (
  resolver: GraphQLResponseResolver<AddAssetFolderMutation, AddAssetFolderMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<AddAssetFolderMutation, AddAssetFolderMutationVariables>(Gql.AddAssetFolderDocument, resolver, options)

export type MoveAssetNodeMutation = Unmasked<Gql.MoveAssetNodeMutation>
export type MoveAssetNodeMutationVariables = Gql.MoveAssetNodeMutationVariables

export const mockMoveAssetNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<MoveAssetNodeMutation, MoveAssetNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<MoveAssetNodeMutation, MoveAssetNodeMutationVariables>(Gql.MoveAssetNodeDocument, resolver, options)

export type ReorderAssetNodeMutation = Unmasked<Gql.ReorderAssetNodeMutation>
export type ReorderAssetNodeMutationVariables = Gql.ReorderAssetNodeMutationVariables

export const mockReorderAssetNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<ReorderAssetNodeMutation, ReorderAssetNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ReorderAssetNodeMutation, ReorderAssetNodeMutationVariables>(Gql.ReorderAssetNodeDocument, resolver, options)

export type DeleteAssetNodeMutation = Unmasked<Gql.DeleteAssetNodeMutation>
export type DeleteAssetNodeMutationVariables = Gql.DeleteAssetNodeMutationVariables

export const mockDeleteAssetNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<DeleteAssetNodeMutation, DeleteAssetNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<DeleteAssetNodeMutation, DeleteAssetNodeMutationVariables>(Gql.DeleteAssetNodeDocument, resolver, options)

export type RenameAssetNodeMutation = Unmasked<Gql.RenameAssetNodeMutation>
export type RenameAssetNodeMutationVariables = Gql.RenameAssetNodeMutationVariables

export const mockRenameAssetNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<RenameAssetNodeMutation, RenameAssetNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RenameAssetNodeMutation, RenameAssetNodeMutationVariables>(Gql.RenameAssetNodeDocument, resolver, options)

export type AssetTreeChangedSubscription = Unmasked<Gql.AssetTreeChangedSubscription>
export type AssetTreeChangedSubscriptionVariables = Gql.AssetTreeChangedSubscriptionVariables

export const mockAssetTreeChangedSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<AssetTreeChangedSubscription, AssetTreeChangedSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<AssetTreeChangedSubscription, AssetTreeChangedSubscriptionVariables>(Gql.AssetTreeChangedDocument, resolver, options)

export type AssetGalleryAssetFragment = Unmasked<Gql.AssetGalleryAssetFragment>

export type AssetGalleryItemFragment = Unmasked<Gql.AssetGalleryItemFragment>

export type LiveAssetIdsQuery = Unmasked<Gql.LiveAssetIdsQuery>
export type LiveAssetIdsQueryVariables = Gql.LiveAssetIdsQueryVariables

export const mockLiveAssetIdsQueryBlocks = (
  resolver: GraphQLResponseResolver<LiveAssetIdsQuery, LiveAssetIdsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<LiveAssetIdsQuery, LiveAssetIdsQueryVariables>(Gql.LiveAssetIdsDocument, resolver, options)

export type AssetVersionRowFragment = Unmasked<Gql.AssetVersionRowFragment>

export type AssetVersionsQuery = Unmasked<Gql.AssetVersionsQuery>
export type AssetVersionsQueryVariables = Gql.AssetVersionsQueryVariables

export const mockAssetVersionsQueryBlocks = (
  resolver: GraphQLResponseResolver<AssetVersionsQuery, AssetVersionsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AssetVersionsQuery, AssetVersionsQueryVariables>(Gql.AssetVersionsDocument, resolver, options)

export type ReloadAssetGalleryAssetQuery = Unmasked<Gql.ReloadAssetGalleryAssetQuery>
export type ReloadAssetGalleryAssetQueryVariables = Gql.ReloadAssetGalleryAssetQueryVariables

export const mockReloadAssetGalleryAssetQueryBlocks = (
  resolver: GraphQLResponseResolver<ReloadAssetGalleryAssetQuery, ReloadAssetGalleryAssetQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<ReloadAssetGalleryAssetQuery, ReloadAssetGalleryAssetQueryVariables>(Gql.ReloadAssetGalleryAssetDocument, resolver, options)

export type RestoreAssetVersionMutation = Unmasked<Gql.RestoreAssetVersionMutation>
export type RestoreAssetVersionMutationVariables = Gql.RestoreAssetVersionMutationVariables

export const mockRestoreAssetVersionMutationBlocks = (
  resolver: GraphQLResponseResolver<RestoreAssetVersionMutation, RestoreAssetVersionMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RestoreAssetVersionMutation, RestoreAssetVersionMutationVariables>(Gql.RestoreAssetVersionDocument, resolver, options)

export type AssetFolderNodesQuery = Unmasked<Gql.AssetFolderNodesQuery>
export type AssetFolderNodesQueryVariables = Gql.AssetFolderNodesQueryVariables

export const mockAssetFolderNodesQueryBlocks = (
  resolver: GraphQLResponseResolver<AssetFolderNodesQuery, AssetFolderNodesQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AssetFolderNodesQuery, AssetFolderNodesQueryVariables>(Gql.AssetFolderNodesDocument, resolver, options)

export type AssetSearchNodesQuery = Unmasked<Gql.AssetSearchNodesQuery>
export type AssetSearchNodesQueryVariables = Gql.AssetSearchNodesQueryVariables

export const mockAssetSearchNodesQueryBlocks = (
  resolver: GraphQLResponseResolver<AssetSearchNodesQuery, AssetSearchNodesQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AssetSearchNodesQuery, AssetSearchNodesQueryVariables>(Gql.AssetSearchNodesDocument, resolver, options)

export type UpdateAssetMetadataMutation = Unmasked<Gql.UpdateAssetMetadataMutation>
export type UpdateAssetMetadataMutationVariables = Gql.UpdateAssetMetadataMutationVariables

export const mockUpdateAssetMetadataMutationBlocks = (
  resolver: GraphQLResponseResolver<UpdateAssetMetadataMutation, UpdateAssetMetadataMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<UpdateAssetMetadataMutation, UpdateAssetMetadataMutationVariables>(Gql.UpdateAssetMetadataDocument, resolver, options)

export type AssetUploadAssetFragment = Unmasked<Gql.AssetUploadAssetFragment>

export type AssetUploadConfigQuery = Unmasked<Gql.AssetUploadConfigQuery>
export type AssetUploadConfigQueryVariables = Gql.AssetUploadConfigQueryVariables

export const mockAssetUploadConfigQueryBlocks = (
  resolver: GraphQLResponseResolver<AssetUploadConfigQuery, AssetUploadConfigQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AssetUploadConfigQuery, AssetUploadConfigQueryVariables>(Gql.AssetUploadConfigDocument, resolver, options)

export type AssetUploadPartsQuery = Unmasked<Gql.AssetUploadPartsQuery>
export type AssetUploadPartsQueryVariables = Gql.AssetUploadPartsQueryVariables

export const mockAssetUploadPartsQueryBlocks = (
  resolver: GraphQLResponseResolver<AssetUploadPartsQuery, AssetUploadPartsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AssetUploadPartsQuery, AssetUploadPartsQueryVariables>(Gql.AssetUploadPartsDocument, resolver, options)

export type CreateAssetUploadMutation = Unmasked<Gql.CreateAssetUploadMutation>
export type CreateAssetUploadMutationVariables = Gql.CreateAssetUploadMutationVariables

export const mockCreateAssetUploadMutationBlocks = (
  resolver: GraphQLResponseResolver<CreateAssetUploadMutation, CreateAssetUploadMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<CreateAssetUploadMutation, CreateAssetUploadMutationVariables>(Gql.CreateAssetUploadDocument, resolver, options)

export type CreateAssetMultipartUploadMutation = Unmasked<Gql.CreateAssetMultipartUploadMutation>
export type CreateAssetMultipartUploadMutationVariables = Gql.CreateAssetMultipartUploadMutationVariables

export const mockCreateAssetMultipartUploadMutationBlocks = (
  resolver: GraphQLResponseResolver<CreateAssetMultipartUploadMutation, CreateAssetMultipartUploadMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<CreateAssetMultipartUploadMutation, CreateAssetMultipartUploadMutationVariables>(Gql.CreateAssetMultipartUploadDocument, resolver, options)

export type CreateAssetReplacementUploadMutation = Unmasked<Gql.CreateAssetReplacementUploadMutation>
export type CreateAssetReplacementUploadMutationVariables = Gql.CreateAssetReplacementUploadMutationVariables

export const mockCreateAssetReplacementUploadMutationBlocks = (
  resolver: GraphQLResponseResolver<CreateAssetReplacementUploadMutation, CreateAssetReplacementUploadMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<CreateAssetReplacementUploadMutation, CreateAssetReplacementUploadMutationVariables>(Gql.CreateAssetReplacementUploadDocument, resolver, options)

export type CreateAssetReplacementMultipartUploadMutation = Unmasked<Gql.CreateAssetReplacementMultipartUploadMutation>
export type CreateAssetReplacementMultipartUploadMutationVariables = Gql.CreateAssetReplacementMultipartUploadMutationVariables

export const mockCreateAssetReplacementMultipartUploadMutationBlocks = (
  resolver: GraphQLResponseResolver<CreateAssetReplacementMultipartUploadMutation, CreateAssetReplacementMultipartUploadMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<CreateAssetReplacementMultipartUploadMutation, CreateAssetReplacementMultipartUploadMutationVariables>(Gql.CreateAssetReplacementMultipartUploadDocument, resolver, options)

export type AssetPendingReplacementQuery = Unmasked<Gql.AssetPendingReplacementQuery>
export type AssetPendingReplacementQueryVariables = Gql.AssetPendingReplacementQueryVariables

export const mockAssetPendingReplacementQueryBlocks = (
  resolver: GraphQLResponseResolver<AssetPendingReplacementQuery, AssetPendingReplacementQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AssetPendingReplacementQuery, AssetPendingReplacementQueryVariables>(Gql.AssetPendingReplacementDocument, resolver, options)

export type AssetReplacementUploadQuery = Unmasked<Gql.AssetReplacementUploadQuery>
export type AssetReplacementUploadQueryVariables = Gql.AssetReplacementUploadQueryVariables

export const mockAssetReplacementUploadQueryBlocks = (
  resolver: GraphQLResponseResolver<AssetReplacementUploadQuery, AssetReplacementUploadQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AssetReplacementUploadQuery, AssetReplacementUploadQueryVariables>(Gql.AssetReplacementUploadDocument, resolver, options)

export type SignAssetPartMutation = Unmasked<Gql.SignAssetPartMutation>
export type SignAssetPartMutationVariables = Gql.SignAssetPartMutationVariables

export const mockSignAssetPartMutationBlocks = (
  resolver: GraphQLResponseResolver<SignAssetPartMutation, SignAssetPartMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<SignAssetPartMutation, SignAssetPartMutationVariables>(Gql.SignAssetPartDocument, resolver, options)

export type CompleteAssetMultipartUploadMutation = Unmasked<Gql.CompleteAssetMultipartUploadMutation>
export type CompleteAssetMultipartUploadMutationVariables = Gql.CompleteAssetMultipartUploadMutationVariables

export const mockCompleteAssetMultipartUploadMutationBlocks = (
  resolver: GraphQLResponseResolver<CompleteAssetMultipartUploadMutation, CompleteAssetMultipartUploadMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<CompleteAssetMultipartUploadMutation, CompleteAssetMultipartUploadMutationVariables>(Gql.CompleteAssetMultipartUploadDocument, resolver, options)

export type AbortAssetUploadMutation = Unmasked<Gql.AbortAssetUploadMutation>
export type AbortAssetUploadMutationVariables = Gql.AbortAssetUploadMutationVariables

export const mockAbortAssetUploadMutationBlocks = (
  resolver: GraphQLResponseResolver<AbortAssetUploadMutation, AbortAssetUploadMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<AbortAssetUploadMutation, AbortAssetUploadMutationVariables>(Gql.AbortAssetUploadDocument, resolver, options)

export type FinalizeAssetUploadMutation = Unmasked<Gql.FinalizeAssetUploadMutation>
export type FinalizeAssetUploadMutationVariables = Gql.FinalizeAssetUploadMutationVariables

export const mockFinalizeAssetUploadMutationBlocks = (
  resolver: GraphQLResponseResolver<FinalizeAssetUploadMutation, FinalizeAssetUploadMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<FinalizeAssetUploadMutation, FinalizeAssetUploadMutationVariables>(Gql.FinalizeAssetUploadDocument, resolver, options)

export type RetryAssetProcessingMutation = Unmasked<Gql.RetryAssetProcessingMutation>
export type RetryAssetProcessingMutationVariables = Gql.RetryAssetProcessingMutationVariables

export const mockRetryAssetProcessingMutationBlocks = (
  resolver: GraphQLResponseResolver<RetryAssetProcessingMutation, RetryAssetProcessingMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RetryAssetProcessingMutation, RetryAssetProcessingMutationVariables>(Gql.RetryAssetProcessingDocument, resolver, options)

export type AssetChangedSubscription = Unmasked<Gql.AssetChangedSubscription>
export type AssetChangedSubscriptionVariables = Gql.AssetChangedSubscriptionVariables

export const mockAssetChangedSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<AssetChangedSubscription, AssetChangedSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<AssetChangedSubscription, AssetChangedSubscriptionVariables>(Gql.AssetChangedDocument, resolver, options)

export type CacheChangesSinceQuery = Unmasked<Gql.CacheChangesSinceQuery>
export type CacheChangesSinceQueryVariables = Gql.CacheChangesSinceQueryVariables

export const mockCacheChangesSinceQueryBlocks = (
  resolver: GraphQLResponseResolver<CacheChangesSinceQuery, CacheChangesSinceQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<CacheChangesSinceQuery, CacheChangesSinceQueryVariables>(Gql.CacheChangesSinceDocument, resolver, options)

export type CollectionItemQuery = Unmasked<Gql.CollectionItemQuery>
export type CollectionItemQueryVariables = Gql.CollectionItemQueryVariables

export const mockCollectionItemQueryBlocks = (
  resolver: GraphQLResponseResolver<CollectionItemQuery, CollectionItemQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<CollectionItemQuery, CollectionItemQueryVariables>(Gql.CollectionItemDocument, resolver, options)

export type CollectionCountsQuery = Unmasked<Gql.CollectionCountsQuery>
export type CollectionCountsQueryVariables = Gql.CollectionCountsQueryVariables

export const mockCollectionCountsQueryBlocks = (
  resolver: GraphQLResponseResolver<CollectionCountsQuery, CollectionCountsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<CollectionCountsQuery, CollectionCountsQueryVariables>(Gql.CollectionCountsDocument, resolver, options)

export type CollectionTreeNodesQuery = Unmasked<Gql.CollectionTreeNodesQuery>
export type CollectionTreeNodesQueryVariables = Gql.CollectionTreeNodesQueryVariables

export const mockCollectionTreeNodesQueryBlocks = (
  resolver: GraphQLResponseResolver<CollectionTreeNodesQuery, CollectionTreeNodesQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<CollectionTreeNodesQuery, CollectionTreeNodesQueryVariables>(Gql.CollectionTreeNodesDocument, resolver, options)

export type CollectionGridItemsQuery = Unmasked<Gql.CollectionGridItemsQuery>
export type CollectionGridItemsQueryVariables = Gql.CollectionGridItemsQueryVariables

export const mockCollectionGridItemsQueryBlocks = (
  resolver: GraphQLResponseResolver<CollectionGridItemsQuery, CollectionGridItemsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<CollectionGridItemsQuery, CollectionGridItemsQueryVariables>(Gql.CollectionGridItemsDocument, resolver, options)

export type DeletedCollectionItemsQuery = Unmasked<Gql.DeletedCollectionItemsQuery>
export type DeletedCollectionItemsQueryVariables = Gql.DeletedCollectionItemsQueryVariables

export const mockDeletedCollectionItemsQueryBlocks = (
  resolver: GraphQLResponseResolver<DeletedCollectionItemsQuery, DeletedCollectionItemsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<DeletedCollectionItemsQuery, DeletedCollectionItemsQueryVariables>(Gql.DeletedCollectionItemsDocument, resolver, options)

export type PurgeCollectionItemMutation = Unmasked<Gql.PurgeCollectionItemMutation>
export type PurgeCollectionItemMutationVariables = Gql.PurgeCollectionItemMutationVariables

export const mockPurgeCollectionItemMutationBlocks = (
  resolver: GraphQLResponseResolver<PurgeCollectionItemMutation, PurgeCollectionItemMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<PurgeCollectionItemMutation, PurgeCollectionItemMutationVariables>(Gql.PurgeCollectionItemDocument, resolver, options)

export type EmptyCollectionTrashMutation = Unmasked<Gql.EmptyCollectionTrashMutation>
export type EmptyCollectionTrashMutationVariables = Gql.EmptyCollectionTrashMutationVariables

export const mockEmptyCollectionTrashMutationBlocks = (
  resolver: GraphQLResponseResolver<EmptyCollectionTrashMutation, EmptyCollectionTrashMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<EmptyCollectionTrashMutation, EmptyCollectionTrashMutationVariables>(Gql.EmptyCollectionTrashDocument, resolver, options)

export type CollectionItemCountQuery = Unmasked<Gql.CollectionItemCountQuery>
export type CollectionItemCountQueryVariables = Gql.CollectionItemCountQueryVariables

export const mockCollectionItemCountQueryBlocks = (
  resolver: GraphQLResponseResolver<CollectionItemCountQuery, CollectionItemCountQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<CollectionItemCountQuery, CollectionItemCountQueryVariables>(Gql.CollectionItemCountDocument, resolver, options)

export type ItemReferenceOptionsQuery = Unmasked<Gql.ItemReferenceOptionsQuery>
export type ItemReferenceOptionsQueryVariables = Gql.ItemReferenceOptionsQueryVariables

export const mockItemReferenceOptionsQueryBlocks = (
  resolver: GraphQLResponseResolver<ItemReferenceOptionsQuery, ItemReferenceOptionsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<ItemReferenceOptionsQuery, ItemReferenceOptionsQueryVariables>(Gql.ItemReferenceOptionsDocument, resolver, options)

export type CollectionItemHistoryRowFragment = Unmasked<Gql.CollectionItemHistoryRowFragment>

export type CollectionItemHistoryQuery = Unmasked<Gql.CollectionItemHistoryQuery>
export type CollectionItemHistoryQueryVariables = Gql.CollectionItemHistoryQueryVariables

export const mockCollectionItemHistoryQueryBlocks = (
  resolver: GraphQLResponseResolver<CollectionItemHistoryQuery, CollectionItemHistoryQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<CollectionItemHistoryQuery, CollectionItemHistoryQueryVariables>(Gql.CollectionItemHistoryDocument, resolver, options)

export type CollectionItemHistoryDiffQuery = Unmasked<Gql.CollectionItemHistoryDiffQuery>
export type CollectionItemHistoryDiffQueryVariables = Gql.CollectionItemHistoryDiffQueryVariables

export const mockCollectionItemHistoryDiffQueryBlocks = (
  resolver: GraphQLResponseResolver<CollectionItemHistoryDiffQuery, CollectionItemHistoryDiffQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<CollectionItemHistoryDiffQuery, CollectionItemHistoryDiffQueryVariables>(Gql.CollectionItemHistoryDiffDocument, resolver, options)

export type CollectionItemHistoryDataQuery = Unmasked<Gql.CollectionItemHistoryDataQuery>
export type CollectionItemHistoryDataQueryVariables = Gql.CollectionItemHistoryDataQueryVariables

export const mockCollectionItemHistoryDataQueryBlocks = (
  resolver: GraphQLResponseResolver<CollectionItemHistoryDataQuery, CollectionItemHistoryDataQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<CollectionItemHistoryDataQuery, CollectionItemHistoryDataQueryVariables>(Gql.CollectionItemHistoryDataDocument, resolver, options)

export type DocumentTreeRowFragment = Unmasked<Gql.DocumentTreeRowFragment>

export type WorkspaceBreadcrumbDocumentFragment = Unmasked<Gql.WorkspaceBreadcrumbDocumentFragment>

export type FetchDocumentTreeNodeQuery = Unmasked<Gql.FetchDocumentTreeNodeQuery>
export type FetchDocumentTreeNodeQueryVariables = Gql.FetchDocumentTreeNodeQueryVariables

export const mockFetchDocumentTreeNodeQueryBlocks = (
  resolver: GraphQLResponseResolver<FetchDocumentTreeNodeQuery, FetchDocumentTreeNodeQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<FetchDocumentTreeNodeQuery, FetchDocumentTreeNodeQueryVariables>(Gql.FetchDocumentTreeNodeDocument, resolver, options)

export type FetchSubtreeQuery = Unmasked<Gql.FetchSubtreeQuery>
export type FetchSubtreeQueryVariables = Gql.FetchSubtreeQueryVariables

export const mockFetchSubtreeQueryBlocks = (
  resolver: GraphQLResponseResolver<FetchSubtreeQuery, FetchSubtreeQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<FetchSubtreeQuery, FetchSubtreeQueryVariables>(Gql.FetchSubtreeDocument, resolver, options)

export type AddTreeNodeMutation = Unmasked<Gql.AddTreeNodeMutation>
export type AddTreeNodeMutationVariables = Gql.AddTreeNodeMutationVariables

export const mockAddTreeNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<AddTreeNodeMutation, AddTreeNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<AddTreeNodeMutation, AddTreeNodeMutationVariables>(Gql.AddTreeNodeDocument, resolver, options)

export type MoveTreeNodeMutation = Unmasked<Gql.MoveTreeNodeMutation>
export type MoveTreeNodeMutationVariables = Gql.MoveTreeNodeMutationVariables

export const mockMoveTreeNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<MoveTreeNodeMutation, MoveTreeNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<MoveTreeNodeMutation, MoveTreeNodeMutationVariables>(Gql.MoveTreeNodeDocument, resolver, options)

export type ReorderTreeNodeMutation = Unmasked<Gql.ReorderTreeNodeMutation>
export type ReorderTreeNodeMutationVariables = Gql.ReorderTreeNodeMutationVariables

export const mockReorderTreeNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<ReorderTreeNodeMutation, ReorderTreeNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ReorderTreeNodeMutation, ReorderTreeNodeMutationVariables>(Gql.ReorderTreeNodeDocument, resolver, options)

export type DeleteTreeNodeMutation = Unmasked<Gql.DeleteTreeNodeMutation>
export type DeleteTreeNodeMutationVariables = Gql.DeleteTreeNodeMutationVariables

export const mockDeleteTreeNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<DeleteTreeNodeMutation, DeleteTreeNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<DeleteTreeNodeMutation, DeleteTreeNodeMutationVariables>(Gql.DeleteTreeNodeDocument, resolver, options)

export type CreatePageMutation = Unmasked<Gql.CreatePageMutation>
export type CreatePageMutationVariables = Gql.CreatePageMutationVariables

export const mockCreatePageMutationBlocks = (
  resolver: GraphQLResponseResolver<CreatePageMutation, CreatePageMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<CreatePageMutation, CreatePageMutationVariables>(Gql.CreatePageDocument, resolver, options)

export type RenameTreeNodeMutation = Unmasked<Gql.RenameTreeNodeMutation>
export type RenameTreeNodeMutationVariables = Gql.RenameTreeNodeMutationVariables

export const mockRenameTreeNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<RenameTreeNodeMutation, RenameTreeNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RenameTreeNodeMutation, RenameTreeNodeMutationVariables>(Gql.RenameTreeNodeDocument, resolver, options)

export type AddFolderMutation = Unmasked<Gql.AddFolderMutation>
export type AddFolderMutationVariables = Gql.AddFolderMutationVariables

export const mockAddFolderMutationBlocks = (
  resolver: GraphQLResponseResolver<AddFolderMutation, AddFolderMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<AddFolderMutation, AddFolderMutationVariables>(Gql.AddFolderDocument, resolver, options)

export type DocumentTreeChangedSubscription = Unmasked<Gql.DocumentTreeChangedSubscription>
export type DocumentTreeChangedSubscriptionVariables = Gql.DocumentTreeChangedSubscriptionVariables

export const mockDocumentTreeChangedSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<DocumentTreeChangedSubscription, DocumentTreeChangedSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<DocumentTreeChangedSubscription, DocumentTreeChangedSubscriptionVariables>(Gql.DocumentTreeChangedDocument, resolver, options)

export type UpdateTreeNodeMutation = Unmasked<Gql.UpdateTreeNodeMutation>
export type UpdateTreeNodeMutationVariables = Gql.UpdateTreeNodeMutationVariables

export const mockUpdateTreeNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<UpdateTreeNodeMutation, UpdateTreeNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<UpdateTreeNodeMutation, UpdateTreeNodeMutationVariables>(Gql.UpdateTreeNodeDocument, resolver, options)

export type DuplicateTreeNodeMutation = Unmasked<Gql.DuplicateTreeNodeMutation>
export type DuplicateTreeNodeMutationVariables = Gql.DuplicateTreeNodeMutationVariables

export const mockDuplicateTreeNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<DuplicateTreeNodeMutation, DuplicateTreeNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<DuplicateTreeNodeMutation, DuplicateTreeNodeMutationVariables>(Gql.DuplicateTreeNodeDocument, resolver, options)

export type DocumentVariantFragment = Unmasked<Gql.DocumentVariantFragment>

export type FetchDocumentVariantsQuery = Unmasked<Gql.FetchDocumentVariantsQuery>
export type FetchDocumentVariantsQueryVariables = Gql.FetchDocumentVariantsQueryVariables

export const mockFetchDocumentVariantsQueryBlocks = (
  resolver: GraphQLResponseResolver<FetchDocumentVariantsQuery, FetchDocumentVariantsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<FetchDocumentVariantsQuery, FetchDocumentVariantsQueryVariables>(Gql.FetchDocumentVariantsDocument, resolver, options)

export type CreateDocumentVariantMutation = Unmasked<Gql.CreateDocumentVariantMutation>
export type CreateDocumentVariantMutationVariables = Gql.CreateDocumentVariantMutationVariables

export const mockCreateDocumentVariantMutationBlocks = (
  resolver: GraphQLResponseResolver<CreateDocumentVariantMutation, CreateDocumentVariantMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<CreateDocumentVariantMutation, CreateDocumentVariantMutationVariables>(Gql.CreateDocumentVariantDocument, resolver, options)

export type UpdateDocumentVariantSettingsMutation = Unmasked<Gql.UpdateDocumentVariantSettingsMutation>
export type UpdateDocumentVariantSettingsMutationVariables = Gql.UpdateDocumentVariantSettingsMutationVariables

export const mockUpdateDocumentVariantSettingsMutationBlocks = (
  resolver: GraphQLResponseResolver<UpdateDocumentVariantSettingsMutation, UpdateDocumentVariantSettingsMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<UpdateDocumentVariantSettingsMutation, UpdateDocumentVariantSettingsMutationVariables>(Gql.UpdateDocumentVariantSettingsDocument, resolver, options)

export type DeleteDocumentVariantMutation = Unmasked<Gql.DeleteDocumentVariantMutation>
export type DeleteDocumentVariantMutationVariables = Gql.DeleteDocumentVariantMutationVariables

export const mockDeleteDocumentVariantMutationBlocks = (
  resolver: GraphQLResponseResolver<DeleteDocumentVariantMutation, DeleteDocumentVariantMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<DeleteDocumentVariantMutation, DeleteDocumentVariantMutationVariables>(Gql.DeleteDocumentVariantDocument, resolver, options)

export type QueueVariantUnpublishMutation = Unmasked<Gql.QueueVariantUnpublishMutation>
export type QueueVariantUnpublishMutationVariables = Gql.QueueVariantUnpublishMutationVariables

export const mockQueueVariantUnpublishMutationBlocks = (
  resolver: GraphQLResponseResolver<QueueVariantUnpublishMutation, QueueVariantUnpublishMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<QueueVariantUnpublishMutation, QueueVariantUnpublishMutationVariables>(Gql.QueueVariantUnpublishDocument, resolver, options)

export type QueueVariantPublishContentMutation = Unmasked<Gql.QueueVariantPublishContentMutation>
export type QueueVariantPublishContentMutationVariables = Gql.QueueVariantPublishContentMutationVariables

export const mockQueueVariantPublishContentMutationBlocks = (
  resolver: GraphQLResponseResolver<QueueVariantPublishContentMutation, QueueVariantPublishContentMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<QueueVariantPublishContentMutation, QueueVariantPublishContentMutationVariables>(Gql.QueueVariantPublishContentDocument, resolver, options)

export type DocumentVariantChangedSubscription = Unmasked<Gql.DocumentVariantChangedSubscription>
export type DocumentVariantChangedSubscriptionVariables = Gql.DocumentVariantChangedSubscriptionVariables

export const mockDocumentVariantChangedSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<DocumentVariantChangedSubscription, DocumentVariantChangedSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<DocumentVariantChangedSubscription, DocumentVariantChangedSubscriptionVariables>(Gql.DocumentVariantChangedDocument, resolver, options)

export type DocumentMetaChangedSubscription = Unmasked<Gql.DocumentMetaChangedSubscription>
export type DocumentMetaChangedSubscriptionVariables = Gql.DocumentMetaChangedSubscriptionVariables

export const mockDocumentMetaChangedSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<DocumentMetaChangedSubscription, DocumentMetaChangedSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<DocumentMetaChangedSubscription, DocumentMetaChangedSubscriptionVariables>(Gql.DocumentMetaChangedDocument, resolver, options)

export type ContentPublishingAssetsQuery = Unmasked<Gql.ContentPublishingAssetsQuery>
export type ContentPublishingAssetsQueryVariables = Gql.ContentPublishingAssetsQueryVariables

export const mockContentPublishingAssetsQueryBlocks = (
  resolver: GraphQLResponseResolver<ContentPublishingAssetsQuery, ContentPublishingAssetsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<ContentPublishingAssetsQuery, ContentPublishingAssetsQueryVariables>(Gql.ContentPublishingAssetsDocument, resolver, options)

export type DocumentVariantChangedForDocumentSubscription = Unmasked<Gql.DocumentVariantChangedForDocumentSubscription>
export type DocumentVariantChangedForDocumentSubscriptionVariables = Gql.DocumentVariantChangedForDocumentSubscriptionVariables

export const mockDocumentVariantChangedForDocumentSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<DocumentVariantChangedForDocumentSubscription, DocumentVariantChangedForDocumentSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<DocumentVariantChangedForDocumentSubscription, DocumentVariantChangedForDocumentSubscriptionVariables>(Gql.DocumentVariantChangedForDocumentDocument, resolver, options)

export type SyncContentIndexSpecMutation = Unmasked<Gql.SyncContentIndexSpecMutation>
export type SyncContentIndexSpecMutationVariables = Gql.SyncContentIndexSpecMutationVariables

export const mockSyncContentIndexSpecMutationBlocks = (
  resolver: GraphQLResponseResolver<SyncContentIndexSpecMutation, SyncContentIndexSpecMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<SyncContentIndexSpecMutation, SyncContentIndexSpecMutationVariables>(Gql.SyncContentIndexSpecDocument, resolver, options)

export type FetchPreviewSnapshotQuery = Unmasked<Gql.FetchPreviewSnapshotQuery>
export type FetchPreviewSnapshotQueryVariables = Gql.FetchPreviewSnapshotQueryVariables

export const mockFetchPreviewSnapshotQueryBlocks = (
  resolver: GraphQLResponseResolver<FetchPreviewSnapshotQuery, FetchPreviewSnapshotQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<FetchPreviewSnapshotQuery, FetchPreviewSnapshotQueryVariables>(Gql.FetchPreviewSnapshotDocument, resolver, options)

export type PublishOpFragment = Unmasked<Gql.PublishOpFragment>

export type PublishSummaryFragment = Unmasked<Gql.PublishSummaryFragment>

export type DraftPublishQuery = Unmasked<Gql.DraftPublishQuery>
export type DraftPublishQueryVariables = Gql.DraftPublishQueryVariables

export const mockDraftPublishQueryBlocks = (
  resolver: GraphQLResponseResolver<DraftPublishQuery, DraftPublishQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<DraftPublishQuery, DraftPublishQueryVariables>(Gql.DraftPublishDocument, resolver, options)

export type PendingVariantOpQuery = Unmasked<Gql.PendingVariantOpQuery>
export type PendingVariantOpQueryVariables = Gql.PendingVariantOpQueryVariables

export const mockPendingVariantOpQueryBlocks = (
  resolver: GraphQLResponseResolver<PendingVariantOpQuery, PendingVariantOpQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<PendingVariantOpQuery, PendingVariantOpQueryVariables>(Gql.PendingVariantOpDocument, resolver, options)

export type SubmitPublishUiMutation = Unmasked<Gql.SubmitPublishUiMutation>
export type SubmitPublishUiMutationVariables = Gql.SubmitPublishUiMutationVariables

export const mockSubmitPublishUiMutationBlocks = (
  resolver: GraphQLResponseResolver<SubmitPublishUiMutation, SubmitPublishUiMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<SubmitPublishUiMutation, SubmitPublishUiMutationVariables>(Gql.SubmitPublishUiDocument, resolver, options)

export type LatestSubmittedPublishQuery = Unmasked<Gql.LatestSubmittedPublishQuery>
export type LatestSubmittedPublishQueryVariables = Gql.LatestSubmittedPublishQueryVariables

export const mockLatestSubmittedPublishQueryBlocks = (
  resolver: GraphQLResponseResolver<LatestSubmittedPublishQuery, LatestSubmittedPublishQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<LatestSubmittedPublishQuery, LatestSubmittedPublishQueryVariables>(Gql.LatestSubmittedPublishDocument, resolver, options)

export type PublishChangedSubscription = Unmasked<Gql.PublishChangedSubscription>
export type PublishChangedSubscriptionVariables = Gql.PublishChangedSubscriptionVariables

export const mockPublishChangedSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<PublishChangedSubscription, PublishChangedSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<PublishChangedSubscription, PublishChangedSubscriptionVariables>(Gql.PublishChangedDocument, resolver, options)

export type PublishesFinishedSinceQuery = Unmasked<Gql.PublishesFinishedSinceQuery>
export type PublishesFinishedSinceQueryVariables = Gql.PublishesFinishedSinceQueryVariables

export const mockPublishesFinishedSinceQueryBlocks = (
  resolver: GraphQLResponseResolver<PublishesFinishedSinceQuery, PublishesFinishedSinceQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<PublishesFinishedSinceQuery, PublishesFinishedSinceQueryVariables>(Gql.PublishesFinishedSinceDocument, resolver, options)

export type PublishOperationChangedSubscription = Unmasked<Gql.PublishOperationChangedSubscription>
export type PublishOperationChangedSubscriptionVariables = Gql.PublishOperationChangedSubscriptionVariables

export const mockPublishOperationChangedSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<PublishOperationChangedSubscription, PublishOperationChangedSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<PublishOperationChangedSubscription, PublishOperationChangedSubscriptionVariables>(Gql.PublishOperationChangedDocument, resolver, options)

export type HydratePublishQuery = Unmasked<Gql.HydratePublishQuery>
export type HydratePublishQueryVariables = Gql.HydratePublishQueryVariables

export const mockHydratePublishQueryBlocks = (
  resolver: GraphQLResponseResolver<HydratePublishQuery, HydratePublishQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<HydratePublishQuery, HydratePublishQueryVariables>(Gql.HydratePublishDocument, resolver, options)

export type UsageDocumentFragment = Unmasked<Gql.UsageDocumentFragment>

export type UsageItemFragment = Unmasked<Gql.UsageItemFragment>

export type UsageReferenceFragment = Unmasked<Gql.UsageReferenceFragment>

export type NodeUsagesQuery = Unmasked<Gql.NodeUsagesQuery>
export type NodeUsagesQueryVariables = Gql.NodeUsagesQueryVariables

export const mockNodeUsagesQueryBlocks = (
  resolver: GraphQLResponseResolver<NodeUsagesQuery, NodeUsagesQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<NodeUsagesQuery, NodeUsagesQueryVariables>(Gql.NodeUsagesDocument, resolver, options)

export type ItemUsagesQuery = Unmasked<Gql.ItemUsagesQuery>
export type ItemUsagesQueryVariables = Gql.ItemUsagesQueryVariables

export const mockItemUsagesQueryBlocks = (
  resolver: GraphQLResponseResolver<ItemUsagesQuery, ItemUsagesQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<ItemUsagesQuery, ItemUsagesQueryVariables>(Gql.ItemUsagesDocument, resolver, options)

export type PublishReferenceWarningsQuery = Unmasked<Gql.PublishReferenceWarningsQuery>
export type PublishReferenceWarningsQueryVariables = Gql.PublishReferenceWarningsQueryVariables

export const mockPublishReferenceWarningsQueryBlocks = (
  resolver: GraphQLResponseResolver<PublishReferenceWarningsQuery, PublishReferenceWarningsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<PublishReferenceWarningsQuery, PublishReferenceWarningsQueryVariables>(Gql.PublishReferenceWarningsDocument, resolver, options)

export type AssetDeliveryQuery = Unmasked<Gql.AssetDeliveryQuery>
export type AssetDeliveryQueryVariables = Gql.AssetDeliveryQueryVariables

export const mockAssetDeliveryQueryBlocks = (
  resolver: GraphQLResponseResolver<AssetDeliveryQuery, AssetDeliveryQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AssetDeliveryQuery, AssetDeliveryQueryVariables>(Gql.AssetDeliveryDocument, resolver, options)

export type OrphanedDocumentRowFragment = Unmasked<Gql.OrphanedDocumentRowFragment>

export type OrphanedDocumentsQuery = Unmasked<Gql.OrphanedDocumentsQuery>
export type OrphanedDocumentsQueryVariables = Gql.OrphanedDocumentsQueryVariables

export const mockOrphanedDocumentsQueryBlocks = (
  resolver: GraphQLResponseResolver<OrphanedDocumentsQuery, OrphanedDocumentsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<OrphanedDocumentsQuery, OrphanedDocumentsQueryVariables>(Gql.OrphanedDocumentsDocument, resolver, options)

export type DocumentPublishHistoryRowFragment = Unmasked<Gql.DocumentPublishHistoryRowFragment>

export type DocumentPublishHistoryQuery = Unmasked<Gql.DocumentPublishHistoryQuery>
export type DocumentPublishHistoryQueryVariables = Gql.DocumentPublishHistoryQueryVariables

export const mockDocumentPublishHistoryQueryBlocks = (
  resolver: GraphQLResponseResolver<DocumentPublishHistoryQuery, DocumentPublishHistoryQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<DocumentPublishHistoryQuery, DocumentPublishHistoryQueryVariables>(Gql.DocumentPublishHistoryDocument, resolver, options)

export type DocumentPublishHistoryDiffQuery = Unmasked<Gql.DocumentPublishHistoryDiffQuery>
export type DocumentPublishHistoryDiffQueryVariables = Gql.DocumentPublishHistoryDiffQueryVariables

export const mockDocumentPublishHistoryDiffQueryBlocks = (
  resolver: GraphQLResponseResolver<DocumentPublishHistoryDiffQuery, DocumentPublishHistoryDiffQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<DocumentPublishHistoryDiffQuery, DocumentPublishHistoryDiffQueryVariables>(Gql.DocumentPublishHistoryDiffDocument, resolver, options)

export type RestoreDeletedTreeNodeMutation = Unmasked<Gql.RestoreDeletedTreeNodeMutation>
export type RestoreDeletedTreeNodeMutationVariables = Gql.RestoreDeletedTreeNodeMutationVariables

export const mockRestoreDeletedTreeNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<RestoreDeletedTreeNodeMutation, RestoreDeletedTreeNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RestoreDeletedTreeNodeMutation, RestoreDeletedTreeNodeMutationVariables>(Gql.RestoreDeletedTreeNodeDocument, resolver, options)

export type RestoreDeletedSymbolNodeMutation = Unmasked<Gql.RestoreDeletedSymbolNodeMutation>
export type RestoreDeletedSymbolNodeMutationVariables = Gql.RestoreDeletedSymbolNodeMutationVariables

export const mockRestoreDeletedSymbolNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<RestoreDeletedSymbolNodeMutation, RestoreDeletedSymbolNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RestoreDeletedSymbolNodeMutation, RestoreDeletedSymbolNodeMutationVariables>(Gql.RestoreDeletedSymbolNodeDocument, resolver, options)

export type RestoreDeletedTemplateNodeMutation = Unmasked<Gql.RestoreDeletedTemplateNodeMutation>
export type RestoreDeletedTemplateNodeMutationVariables = Gql.RestoreDeletedTemplateNodeMutationVariables

export const mockRestoreDeletedTemplateNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<RestoreDeletedTemplateNodeMutation, RestoreDeletedTemplateNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RestoreDeletedTemplateNodeMutation, RestoreDeletedTemplateNodeMutationVariables>(Gql.RestoreDeletedTemplateNodeDocument, resolver, options)

export type RestoreDeletedAssetNodeMutation = Unmasked<Gql.RestoreDeletedAssetNodeMutation>
export type RestoreDeletedAssetNodeMutationVariables = Gql.RestoreDeletedAssetNodeMutationVariables

export const mockRestoreDeletedAssetNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<RestoreDeletedAssetNodeMutation, RestoreDeletedAssetNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RestoreDeletedAssetNodeMutation, RestoreDeletedAssetNodeMutationVariables>(Gql.RestoreDeletedAssetNodeDocument, resolver, options)

export type PurgeDeletedTreeNodeMutation = Unmasked<Gql.PurgeDeletedTreeNodeMutation>
export type PurgeDeletedTreeNodeMutationVariables = Gql.PurgeDeletedTreeNodeMutationVariables

export const mockPurgeDeletedTreeNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<PurgeDeletedTreeNodeMutation, PurgeDeletedTreeNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<PurgeDeletedTreeNodeMutation, PurgeDeletedTreeNodeMutationVariables>(Gql.PurgeDeletedTreeNodeDocument, resolver, options)

export type EmptyDocumentTrashMutation = Unmasked<Gql.EmptyDocumentTrashMutation>
export type EmptyDocumentTrashMutationVariables = Gql.EmptyDocumentTrashMutationVariables

export const mockEmptyDocumentTrashMutationBlocks = (
  resolver: GraphQLResponseResolver<EmptyDocumentTrashMutation, EmptyDocumentTrashMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<EmptyDocumentTrashMutation, EmptyDocumentTrashMutationVariables>(Gql.EmptyDocumentTrashDocument, resolver, options)

export type PurgeDeletedSymbolNodeMutation = Unmasked<Gql.PurgeDeletedSymbolNodeMutation>
export type PurgeDeletedSymbolNodeMutationVariables = Gql.PurgeDeletedSymbolNodeMutationVariables

export const mockPurgeDeletedSymbolNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<PurgeDeletedSymbolNodeMutation, PurgeDeletedSymbolNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<PurgeDeletedSymbolNodeMutation, PurgeDeletedSymbolNodeMutationVariables>(Gql.PurgeDeletedSymbolNodeDocument, resolver, options)

export type EmptySymbolTrashMutation = Unmasked<Gql.EmptySymbolTrashMutation>
export type EmptySymbolTrashMutationVariables = Gql.EmptySymbolTrashMutationVariables

export const mockEmptySymbolTrashMutationBlocks = (
  resolver: GraphQLResponseResolver<EmptySymbolTrashMutation, EmptySymbolTrashMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<EmptySymbolTrashMutation, EmptySymbolTrashMutationVariables>(Gql.EmptySymbolTrashDocument, resolver, options)

export type PurgeDeletedTemplateNodeMutation = Unmasked<Gql.PurgeDeletedTemplateNodeMutation>
export type PurgeDeletedTemplateNodeMutationVariables = Gql.PurgeDeletedTemplateNodeMutationVariables

export const mockPurgeDeletedTemplateNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<PurgeDeletedTemplateNodeMutation, PurgeDeletedTemplateNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<PurgeDeletedTemplateNodeMutation, PurgeDeletedTemplateNodeMutationVariables>(Gql.PurgeDeletedTemplateNodeDocument, resolver, options)

export type EmptyTemplateTrashMutation = Unmasked<Gql.EmptyTemplateTrashMutation>
export type EmptyTemplateTrashMutationVariables = Gql.EmptyTemplateTrashMutationVariables

export const mockEmptyTemplateTrashMutationBlocks = (
  resolver: GraphQLResponseResolver<EmptyTemplateTrashMutation, EmptyTemplateTrashMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<EmptyTemplateTrashMutation, EmptyTemplateTrashMutationVariables>(Gql.EmptyTemplateTrashDocument, resolver, options)

export type PurgeDeletedAssetNodeMutation = Unmasked<Gql.PurgeDeletedAssetNodeMutation>
export type PurgeDeletedAssetNodeMutationVariables = Gql.PurgeDeletedAssetNodeMutationVariables

export const mockPurgeDeletedAssetNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<PurgeDeletedAssetNodeMutation, PurgeDeletedAssetNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<PurgeDeletedAssetNodeMutation, PurgeDeletedAssetNodeMutationVariables>(Gql.PurgeDeletedAssetNodeDocument, resolver, options)

export type EmptyAssetTrashMutation = Unmasked<Gql.EmptyAssetTrashMutation>
export type EmptyAssetTrashMutationVariables = Gql.EmptyAssetTrashMutationVariables

export const mockEmptyAssetTrashMutationBlocks = (
  resolver: GraphQLResponseResolver<EmptyAssetTrashMutation, EmptyAssetTrashMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<EmptyAssetTrashMutation, EmptyAssetTrashMutationVariables>(Gql.EmptyAssetTrashDocument, resolver, options)

export type RestoreDocumentContentMutation = Unmasked<Gql.RestoreDocumentContentMutation>
export type RestoreDocumentContentMutationVariables = Gql.RestoreDocumentContentMutationVariables

export const mockRestoreDocumentContentMutationBlocks = (
  resolver: GraphQLResponseResolver<RestoreDocumentContentMutation, RestoreDocumentContentMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RestoreDocumentContentMutation, RestoreDocumentContentMutationVariables>(Gql.RestoreDocumentContentDocument, resolver, options)

export type DocumentContentRestoredSubscription = Unmasked<Gql.DocumentContentRestoredSubscription>
export type DocumentContentRestoredSubscriptionVariables = Gql.DocumentContentRestoredSubscriptionVariables

export const mockDocumentContentRestoredSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<DocumentContentRestoredSubscription, DocumentContentRestoredSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<DocumentContentRestoredSubscription, DocumentContentRestoredSubscriptionVariables>(Gql.DocumentContentRestoredDocument, resolver, options)

export type FetchedVariantFragment = Unmasked<Gql.FetchedVariantFragment>

export type FetchPublishedPageBySlugQuery = Unmasked<Gql.FetchPublishedPageBySlugQuery>
export type FetchPublishedPageBySlugQueryVariables = Gql.FetchPublishedPageBySlugQueryVariables

export const mockFetchPublishedPageBySlugQueryBlocks = (
  resolver: GraphQLResponseResolver<FetchPublishedPageBySlugQuery, FetchPublishedPageBySlugQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<FetchPublishedPageBySlugQuery, FetchPublishedPageBySlugQueryVariables>(Gql.FetchPublishedPageBySlugDocument, resolver, options)

export type FetchDraftPageBySlugQuery = Unmasked<Gql.FetchDraftPageBySlugQuery>
export type FetchDraftPageBySlugQueryVariables = Gql.FetchDraftPageBySlugQueryVariables

export const mockFetchDraftPageBySlugQueryBlocks = (
  resolver: GraphQLResponseResolver<FetchDraftPageBySlugQuery, FetchDraftPageBySlugQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<FetchDraftPageBySlugQuery, FetchDraftPageBySlugQueryVariables>(Gql.FetchDraftPageBySlugDocument, resolver, options)

export type FetchPublishedSymbolBySlugQuery = Unmasked<Gql.FetchPublishedSymbolBySlugQuery>
export type FetchPublishedSymbolBySlugQueryVariables = Gql.FetchPublishedSymbolBySlugQueryVariables

export const mockFetchPublishedSymbolBySlugQueryBlocks = (
  resolver: GraphQLResponseResolver<FetchPublishedSymbolBySlugQuery, FetchPublishedSymbolBySlugQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<FetchPublishedSymbolBySlugQuery, FetchPublishedSymbolBySlugQueryVariables>(Gql.FetchPublishedSymbolBySlugDocument, resolver, options)

export type FetchDraftSymbolBySlugQuery = Unmasked<Gql.FetchDraftSymbolBySlugQuery>
export type FetchDraftSymbolBySlugQueryVariables = Gql.FetchDraftSymbolBySlugQueryVariables

export const mockFetchDraftSymbolBySlugQueryBlocks = (
  resolver: GraphQLResponseResolver<FetchDraftSymbolBySlugQuery, FetchDraftSymbolBySlugQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<FetchDraftSymbolBySlugQuery, FetchDraftSymbolBySlugQueryVariables>(Gql.FetchDraftSymbolBySlugDocument, resolver, options)

export type SymbolTreeRowFragment = Unmasked<Gql.SymbolTreeRowFragment>

export type FetchSymbolTreeNodeQuery = Unmasked<Gql.FetchSymbolTreeNodeQuery>
export type FetchSymbolTreeNodeQueryVariables = Gql.FetchSymbolTreeNodeQueryVariables

export const mockFetchSymbolTreeNodeQueryBlocks = (
  resolver: GraphQLResponseResolver<FetchSymbolTreeNodeQuery, FetchSymbolTreeNodeQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<FetchSymbolTreeNodeQuery, FetchSymbolTreeNodeQueryVariables>(Gql.FetchSymbolTreeNodeDocument, resolver, options)

export type FetchSymbolSubtreeQuery = Unmasked<Gql.FetchSymbolSubtreeQuery>
export type FetchSymbolSubtreeQueryVariables = Gql.FetchSymbolSubtreeQueryVariables

export const mockFetchSymbolSubtreeQueryBlocks = (
  resolver: GraphQLResponseResolver<FetchSymbolSubtreeQuery, FetchSymbolSubtreeQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<FetchSymbolSubtreeQuery, FetchSymbolSubtreeQueryVariables>(Gql.FetchSymbolSubtreeDocument, resolver, options)

export type AddSymbolNodeMutation = Unmasked<Gql.AddSymbolNodeMutation>
export type AddSymbolNodeMutationVariables = Gql.AddSymbolNodeMutationVariables

export const mockAddSymbolNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<AddSymbolNodeMutation, AddSymbolNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<AddSymbolNodeMutation, AddSymbolNodeMutationVariables>(Gql.AddSymbolNodeDocument, resolver, options)

export type AddSymbolFolderMutation = Unmasked<Gql.AddSymbolFolderMutation>
export type AddSymbolFolderMutationVariables = Gql.AddSymbolFolderMutationVariables

export const mockAddSymbolFolderMutationBlocks = (
  resolver: GraphQLResponseResolver<AddSymbolFolderMutation, AddSymbolFolderMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<AddSymbolFolderMutation, AddSymbolFolderMutationVariables>(Gql.AddSymbolFolderDocument, resolver, options)

export type MoveSymbolNodeMutation = Unmasked<Gql.MoveSymbolNodeMutation>
export type MoveSymbolNodeMutationVariables = Gql.MoveSymbolNodeMutationVariables

export const mockMoveSymbolNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<MoveSymbolNodeMutation, MoveSymbolNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<MoveSymbolNodeMutation, MoveSymbolNodeMutationVariables>(Gql.MoveSymbolNodeDocument, resolver, options)

export type ReorderSymbolNodeMutation = Unmasked<Gql.ReorderSymbolNodeMutation>
export type ReorderSymbolNodeMutationVariables = Gql.ReorderSymbolNodeMutationVariables

export const mockReorderSymbolNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<ReorderSymbolNodeMutation, ReorderSymbolNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ReorderSymbolNodeMutation, ReorderSymbolNodeMutationVariables>(Gql.ReorderSymbolNodeDocument, resolver, options)

export type DeleteSymbolNodeMutation = Unmasked<Gql.DeleteSymbolNodeMutation>
export type DeleteSymbolNodeMutationVariables = Gql.DeleteSymbolNodeMutationVariables

export const mockDeleteSymbolNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<DeleteSymbolNodeMutation, DeleteSymbolNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<DeleteSymbolNodeMutation, DeleteSymbolNodeMutationVariables>(Gql.DeleteSymbolNodeDocument, resolver, options)

export type RenameSymbolNodeMutation = Unmasked<Gql.RenameSymbolNodeMutation>
export type RenameSymbolNodeMutationVariables = Gql.RenameSymbolNodeMutationVariables

export const mockRenameSymbolNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<RenameSymbolNodeMutation, RenameSymbolNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RenameSymbolNodeMutation, RenameSymbolNodeMutationVariables>(Gql.RenameSymbolNodeDocument, resolver, options)

export type SymbolTreeChangedSubscription = Unmasked<Gql.SymbolTreeChangedSubscription>
export type SymbolTreeChangedSubscriptionVariables = Gql.SymbolTreeChangedSubscriptionVariables

export const mockSymbolTreeChangedSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<SymbolTreeChangedSubscription, SymbolTreeChangedSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<SymbolTreeChangedSubscription, SymbolTreeChangedSubscriptionVariables>(Gql.SymbolTreeChangedDocument, resolver, options)

export type CreateSymbolMutation = Unmasked<Gql.CreateSymbolMutation>
export type CreateSymbolMutationVariables = Gql.CreateSymbolMutationVariables

export const mockCreateSymbolMutationBlocks = (
  resolver: GraphQLResponseResolver<CreateSymbolMutation, CreateSymbolMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<CreateSymbolMutation, CreateSymbolMutationVariables>(Gql.CreateSymbolDocument, resolver, options)

export type CreateSymbolFromContentMutation = Unmasked<Gql.CreateSymbolFromContentMutation>
export type CreateSymbolFromContentMutationVariables = Gql.CreateSymbolFromContentMutationVariables

export const mockCreateSymbolFromContentMutationBlocks = (
  resolver: GraphQLResponseResolver<CreateSymbolFromContentMutation, CreateSymbolFromContentMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<CreateSymbolFromContentMutation, CreateSymbolFromContentMutationVariables>(Gql.CreateSymbolFromContentDocument, resolver, options)

export type UpdateSymbolNodeMutation = Unmasked<Gql.UpdateSymbolNodeMutation>
export type UpdateSymbolNodeMutationVariables = Gql.UpdateSymbolNodeMutationVariables

export const mockUpdateSymbolNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<UpdateSymbolNodeMutation, UpdateSymbolNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<UpdateSymbolNodeMutation, UpdateSymbolNodeMutationVariables>(Gql.UpdateSymbolNodeDocument, resolver, options)

export type DuplicateSymbolNodeMutation = Unmasked<Gql.DuplicateSymbolNodeMutation>
export type DuplicateSymbolNodeMutationVariables = Gql.DuplicateSymbolNodeMutationVariables

export const mockDuplicateSymbolNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<DuplicateSymbolNodeMutation, DuplicateSymbolNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<DuplicateSymbolNodeMutation, DuplicateSymbolNodeMutationVariables>(Gql.DuplicateSymbolNodeDocument, resolver, options)

export type TemplateTreeRowFragment = Unmasked<Gql.TemplateTreeRowFragment>

export type FetchTemplateTreeNodeQuery = Unmasked<Gql.FetchTemplateTreeNodeQuery>
export type FetchTemplateTreeNodeQueryVariables = Gql.FetchTemplateTreeNodeQueryVariables

export const mockFetchTemplateTreeNodeQueryBlocks = (
  resolver: GraphQLResponseResolver<FetchTemplateTreeNodeQuery, FetchTemplateTreeNodeQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<FetchTemplateTreeNodeQuery, FetchTemplateTreeNodeQueryVariables>(Gql.FetchTemplateTreeNodeDocument, resolver, options)

export type FetchTemplateSubtreeQuery = Unmasked<Gql.FetchTemplateSubtreeQuery>
export type FetchTemplateSubtreeQueryVariables = Gql.FetchTemplateSubtreeQueryVariables

export const mockFetchTemplateSubtreeQueryBlocks = (
  resolver: GraphQLResponseResolver<FetchTemplateSubtreeQuery, FetchTemplateSubtreeQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<FetchTemplateSubtreeQuery, FetchTemplateSubtreeQueryVariables>(Gql.FetchTemplateSubtreeDocument, resolver, options)

export type AddTemplateNodeMutation = Unmasked<Gql.AddTemplateNodeMutation>
export type AddTemplateNodeMutationVariables = Gql.AddTemplateNodeMutationVariables

export const mockAddTemplateNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<AddTemplateNodeMutation, AddTemplateNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<AddTemplateNodeMutation, AddTemplateNodeMutationVariables>(Gql.AddTemplateNodeDocument, resolver, options)

export type AddTemplateFolderMutation = Unmasked<Gql.AddTemplateFolderMutation>
export type AddTemplateFolderMutationVariables = Gql.AddTemplateFolderMutationVariables

export const mockAddTemplateFolderMutationBlocks = (
  resolver: GraphQLResponseResolver<AddTemplateFolderMutation, AddTemplateFolderMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<AddTemplateFolderMutation, AddTemplateFolderMutationVariables>(Gql.AddTemplateFolderDocument, resolver, options)

export type MoveTemplateNodeMutation = Unmasked<Gql.MoveTemplateNodeMutation>
export type MoveTemplateNodeMutationVariables = Gql.MoveTemplateNodeMutationVariables

export const mockMoveTemplateNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<MoveTemplateNodeMutation, MoveTemplateNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<MoveTemplateNodeMutation, MoveTemplateNodeMutationVariables>(Gql.MoveTemplateNodeDocument, resolver, options)

export type ReorderTemplateNodeMutation = Unmasked<Gql.ReorderTemplateNodeMutation>
export type ReorderTemplateNodeMutationVariables = Gql.ReorderTemplateNodeMutationVariables

export const mockReorderTemplateNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<ReorderTemplateNodeMutation, ReorderTemplateNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ReorderTemplateNodeMutation, ReorderTemplateNodeMutationVariables>(Gql.ReorderTemplateNodeDocument, resolver, options)

export type DeleteTemplateNodeMutation = Unmasked<Gql.DeleteTemplateNodeMutation>
export type DeleteTemplateNodeMutationVariables = Gql.DeleteTemplateNodeMutationVariables

export const mockDeleteTemplateNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<DeleteTemplateNodeMutation, DeleteTemplateNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<DeleteTemplateNodeMutation, DeleteTemplateNodeMutationVariables>(Gql.DeleteTemplateNodeDocument, resolver, options)

export type RenameTemplateNodeMutation = Unmasked<Gql.RenameTemplateNodeMutation>
export type RenameTemplateNodeMutationVariables = Gql.RenameTemplateNodeMutationVariables

export const mockRenameTemplateNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<RenameTemplateNodeMutation, RenameTemplateNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<RenameTemplateNodeMutation, RenameTemplateNodeMutationVariables>(Gql.RenameTemplateNodeDocument, resolver, options)

export type TemplateTreeChangedSubscription = Unmasked<Gql.TemplateTreeChangedSubscription>
export type TemplateTreeChangedSubscriptionVariables = Gql.TemplateTreeChangedSubscriptionVariables

export const mockTemplateTreeChangedSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<TemplateTreeChangedSubscription, TemplateTreeChangedSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<TemplateTreeChangedSubscription, TemplateTreeChangedSubscriptionVariables>(Gql.TemplateTreeChangedDocument, resolver, options)

export type CreateTemplateMutation = Unmasked<Gql.CreateTemplateMutation>
export type CreateTemplateMutationVariables = Gql.CreateTemplateMutationVariables

export const mockCreateTemplateMutationBlocks = (
  resolver: GraphQLResponseResolver<CreateTemplateMutation, CreateTemplateMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<CreateTemplateMutation, CreateTemplateMutationVariables>(Gql.CreateTemplateDocument, resolver, options)

export type UpdateTemplateNodeMutation = Unmasked<Gql.UpdateTemplateNodeMutation>
export type UpdateTemplateNodeMutationVariables = Gql.UpdateTemplateNodeMutationVariables

export const mockUpdateTemplateNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<UpdateTemplateNodeMutation, UpdateTemplateNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<UpdateTemplateNodeMutation, UpdateTemplateNodeMutationVariables>(Gql.UpdateTemplateNodeDocument, resolver, options)

export type DuplicateTemplateNodeMutation = Unmasked<Gql.DuplicateTemplateNodeMutation>
export type DuplicateTemplateNodeMutationVariables = Gql.DuplicateTemplateNodeMutationVariables

export const mockDuplicateTemplateNodeMutationBlocks = (
  resolver: GraphQLResponseResolver<DuplicateTemplateNodeMutation, DuplicateTemplateNodeMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<DuplicateTemplateNodeMutation, DuplicateTemplateNodeMutationVariables>(Gql.DuplicateTemplateNodeDocument, resolver, options)

export type TemplateDraftQuery = Unmasked<Gql.TemplateDraftQuery>
export type TemplateDraftQueryVariables = Gql.TemplateDraftQueryVariables

export const mockTemplateDraftQueryBlocks = (
  resolver: GraphQLResponseResolver<TemplateDraftQuery, TemplateDraftQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<TemplateDraftQuery, TemplateDraftQueryVariables>(Gql.TemplateDraftDocument, resolver, options)

export type CheckTreeSlugQuery = Unmasked<Gql.CheckTreeSlugQuery>
export type CheckTreeSlugQueryVariables = Gql.CheckTreeSlugQueryVariables

export const mockCheckTreeSlugQueryBlocks = (
  resolver: GraphQLResponseResolver<CheckTreeSlugQuery, CheckTreeSlugQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<CheckTreeSlugQuery, CheckTreeSlugQueryVariables>(Gql.CheckTreeSlugDocument, resolver, options)

export type ContentCollectionItemFragment = Unmasked<Gql.ContentCollectionItemFragment>

export type ContentCollectionItemReadFragment = Unmasked<Gql.ContentCollectionItemReadFragment>

export type ContentCollectionPageItemFragment = Unmasked<Gql.ContentCollectionPageItemFragment>

export type ContentCollectionItemDraftFragment = Unmasked<Gql.ContentCollectionItemDraftFragment>

export type ContentCollectionReferrerFragment = Unmasked<Gql.ContentCollectionReferrerFragment>

export type ContentCollectionItemsQuery = Unmasked<Gql.ContentCollectionItemsQuery>
export type ContentCollectionItemsQueryVariables = Gql.ContentCollectionItemsQueryVariables

export const mockContentCollectionItemsQueryBlocks = (
  resolver: GraphQLResponseResolver<ContentCollectionItemsQuery, ContentCollectionItemsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<ContentCollectionItemsQuery, ContentCollectionItemsQueryVariables>(Gql.ContentCollectionItemsDocument, resolver, options)

export type ContentCollectionItemsBatchQuery = Unmasked<Gql.ContentCollectionItemsBatchQuery>
export type ContentCollectionItemsBatchQueryVariables = Gql.ContentCollectionItemsBatchQueryVariables

export const mockContentCollectionItemsBatchQueryBlocks = (
  resolver: GraphQLResponseResolver<ContentCollectionItemsBatchQuery, ContentCollectionItemsBatchQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<ContentCollectionItemsBatchQuery, ContentCollectionItemsBatchQueryVariables>(Gql.ContentCollectionItemsBatchDocument, resolver, options)

export type ContentCollectionItemsCountQuery = Unmasked<Gql.ContentCollectionItemsCountQuery>
export type ContentCollectionItemsCountQueryVariables = Gql.ContentCollectionItemsCountQueryVariables

export const mockContentCollectionItemsCountQueryBlocks = (
  resolver: GraphQLResponseResolver<ContentCollectionItemsCountQuery, ContentCollectionItemsCountQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<ContentCollectionItemsCountQuery, ContentCollectionItemsCountQueryVariables>(Gql.ContentCollectionItemsCountDocument, resolver, options)

export type ContentCreateCollectionItemMutation = Unmasked<Gql.ContentCreateCollectionItemMutation>
export type ContentCreateCollectionItemMutationVariables = Gql.ContentCreateCollectionItemMutationVariables

export const mockContentCreateCollectionItemMutationBlocks = (
  resolver: GraphQLResponseResolver<ContentCreateCollectionItemMutation, ContentCreateCollectionItemMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ContentCreateCollectionItemMutation, ContentCreateCollectionItemMutationVariables>(Gql.ContentCreateCollectionItemDocument, resolver, options)

export type ContentUpdateCollectionItemMutation = Unmasked<Gql.ContentUpdateCollectionItemMutation>
export type ContentUpdateCollectionItemMutationVariables = Gql.ContentUpdateCollectionItemMutationVariables

export const mockContentUpdateCollectionItemMutationBlocks = (
  resolver: GraphQLResponseResolver<ContentUpdateCollectionItemMutation, ContentUpdateCollectionItemMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ContentUpdateCollectionItemMutation, ContentUpdateCollectionItemMutationVariables>(Gql.ContentUpdateCollectionItemDocument, resolver, options)

export type ContentDeleteCollectionItemMutation = Unmasked<Gql.ContentDeleteCollectionItemMutation>
export type ContentDeleteCollectionItemMutationVariables = Gql.ContentDeleteCollectionItemMutationVariables

export const mockContentDeleteCollectionItemMutationBlocks = (
  resolver: GraphQLResponseResolver<ContentDeleteCollectionItemMutation, ContentDeleteCollectionItemMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ContentDeleteCollectionItemMutation, ContentDeleteCollectionItemMutationVariables>(Gql.ContentDeleteCollectionItemDocument, resolver, options)

export type ContentRestoreCollectionItemMutation = Unmasked<Gql.ContentRestoreCollectionItemMutation>
export type ContentRestoreCollectionItemMutationVariables = Gql.ContentRestoreCollectionItemMutationVariables

export const mockContentRestoreCollectionItemMutationBlocks = (
  resolver: GraphQLResponseResolver<ContentRestoreCollectionItemMutation, ContentRestoreCollectionItemMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ContentRestoreCollectionItemMutation, ContentRestoreCollectionItemMutationVariables>(Gql.ContentRestoreCollectionItemDocument, resolver, options)

export type ContentMoveCollectionItemMutation = Unmasked<Gql.ContentMoveCollectionItemMutation>
export type ContentMoveCollectionItemMutationVariables = Gql.ContentMoveCollectionItemMutationVariables

export const mockContentMoveCollectionItemMutationBlocks = (
  resolver: GraphQLResponseResolver<ContentMoveCollectionItemMutation, ContentMoveCollectionItemMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ContentMoveCollectionItemMutation, ContentMoveCollectionItemMutationVariables>(Gql.ContentMoveCollectionItemDocument, resolver, options)

export type ContentPublishCollectionItemMutation = Unmasked<Gql.ContentPublishCollectionItemMutation>
export type ContentPublishCollectionItemMutationVariables = Gql.ContentPublishCollectionItemMutationVariables

export const mockContentPublishCollectionItemMutationBlocks = (
  resolver: GraphQLResponseResolver<ContentPublishCollectionItemMutation, ContentPublishCollectionItemMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ContentPublishCollectionItemMutation, ContentPublishCollectionItemMutationVariables>(Gql.ContentPublishCollectionItemDocument, resolver, options)

export type ContentUnpublishCollectionItemMutation = Unmasked<Gql.ContentUnpublishCollectionItemMutation>
export type ContentUnpublishCollectionItemMutationVariables = Gql.ContentUnpublishCollectionItemMutationVariables

export const mockContentUnpublishCollectionItemMutationBlocks = (
  resolver: GraphQLResponseResolver<ContentUnpublishCollectionItemMutation, ContentUnpublishCollectionItemMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ContentUnpublishCollectionItemMutation, ContentUnpublishCollectionItemMutationVariables>(Gql.ContentUnpublishCollectionItemDocument, resolver, options)

export type ContentPatchCollectionItemMutation = Unmasked<Gql.ContentPatchCollectionItemMutation>
export type ContentPatchCollectionItemMutationVariables = Gql.ContentPatchCollectionItemMutationVariables

export const mockContentPatchCollectionItemMutationBlocks = (
  resolver: GraphQLResponseResolver<ContentPatchCollectionItemMutation, ContentPatchCollectionItemMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ContentPatchCollectionItemMutation, ContentPatchCollectionItemMutationVariables>(Gql.ContentPatchCollectionItemDocument, resolver, options)

export type ContentUpsertCollectionItemMutation = Unmasked<Gql.ContentUpsertCollectionItemMutation>
export type ContentUpsertCollectionItemMutationVariables = Gql.ContentUpsertCollectionItemMutationVariables

export const mockContentUpsertCollectionItemMutationBlocks = (
  resolver: GraphQLResponseResolver<ContentUpsertCollectionItemMutation, ContentUpsertCollectionItemMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ContentUpsertCollectionItemMutation, ContentUpsertCollectionItemMutationVariables>(Gql.ContentUpsertCollectionItemDocument, resolver, options)

export type ContentImportCollectionItemsMutation = Unmasked<Gql.ContentImportCollectionItemsMutation>
export type ContentImportCollectionItemsMutationVariables = Gql.ContentImportCollectionItemsMutationVariables

export const mockContentImportCollectionItemsMutationBlocks = (
  resolver: GraphQLResponseResolver<ContentImportCollectionItemsMutation, ContentImportCollectionItemsMutationVariables>,
  options?: RequestHandlerOptions,
) => blocks.mutation<ContentImportCollectionItemsMutation, ContentImportCollectionItemsMutationVariables>(Gql.ContentImportCollectionItemsDocument, resolver, options)

export type ContentCollectionChangedSubscription = Unmasked<Gql.ContentCollectionChangedSubscription>
export type ContentCollectionChangedSubscriptionVariables = Gql.ContentCollectionChangedSubscriptionVariables

export const mockContentCollectionChangedSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<ContentCollectionChangedSubscription, ContentCollectionChangedSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<ContentCollectionChangedSubscription, ContentCollectionChangedSubscriptionVariables>(Gql.ContentCollectionChangedDocument, resolver, options)

export type ContentDocumentItemFragment = Unmasked<Gql.ContentDocumentItemFragment>

export type ContentDocumentItemsBatchQuery = Unmasked<Gql.ContentDocumentItemsBatchQuery>
export type ContentDocumentItemsBatchQueryVariables = Gql.ContentDocumentItemsBatchQueryVariables

export const mockContentDocumentItemsBatchQueryBlocks = (
  resolver: GraphQLResponseResolver<ContentDocumentItemsBatchQuery, ContentDocumentItemsBatchQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<ContentDocumentItemsBatchQuery, ContentDocumentItemsBatchQueryVariables>(Gql.ContentDocumentItemsBatchDocument, resolver, options)

export type ContentDocumentItemsCountQuery = Unmasked<Gql.ContentDocumentItemsCountQuery>
export type ContentDocumentItemsCountQueryVariables = Gql.ContentDocumentItemsCountQueryVariables

export const mockContentDocumentItemsCountQueryBlocks = (
  resolver: GraphQLResponseResolver<ContentDocumentItemsCountQuery, ContentDocumentItemsCountQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<ContentDocumentItemsCountQuery, ContentDocumentItemsCountQueryVariables>(Gql.ContentDocumentItemsCountDocument, resolver, options)

export type ContentDocumentIndexChangedSubscription = Unmasked<Gql.ContentDocumentIndexChangedSubscription>
export type ContentDocumentIndexChangedSubscriptionVariables = Gql.ContentDocumentIndexChangedSubscriptionVariables

export const mockContentDocumentIndexChangedSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<ContentDocumentIndexChangedSubscription, ContentDocumentIndexChangedSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<ContentDocumentIndexChangedSubscription, ContentDocumentIndexChangedSubscriptionVariables>(Gql.ContentDocumentIndexChangedDocument, resolver, options)

export type AssetFieldEnrichmentFragment = Unmasked<Gql.AssetFieldEnrichmentFragment>

export type AssetFieldPreviewsQuery = Unmasked<Gql.AssetFieldPreviewsQuery>
export type AssetFieldPreviewsQueryVariables = Gql.AssetFieldPreviewsQueryVariables

export const mockAssetFieldPreviewsQueryBlocks = (
  resolver: GraphQLResponseResolver<AssetFieldPreviewsQuery, AssetFieldPreviewsQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AssetFieldPreviewsQuery, AssetFieldPreviewsQueryVariables>(Gql.AssetFieldPreviewsDocument, resolver, options)

export type AssetWatermarkConfigQuery = Unmasked<Gql.AssetWatermarkConfigQuery>
export type AssetWatermarkConfigQueryVariables = Gql.AssetWatermarkConfigQueryVariables

export const mockAssetWatermarkConfigQueryBlocks = (
  resolver: GraphQLResponseResolver<AssetWatermarkConfigQuery, AssetWatermarkConfigQueryVariables>,
  options?: RequestHandlerOptions,
) => blocks.query<AssetWatermarkConfigQuery, AssetWatermarkConfigQueryVariables>(Gql.AssetWatermarkConfigDocument, resolver, options)

export type AssetRecordChangedSubscription = Unmasked<Gql.AssetRecordChangedSubscription>
export type AssetRecordChangedSubscriptionVariables = Gql.AssetRecordChangedSubscriptionVariables

export const mockAssetRecordChangedSubscriptionBlocks = (
  resolver: GraphQLSubscriptionResolver<AssetRecordChangedSubscription, AssetRecordChangedSubscriptionVariables>,
  options?: GraphQLSubscriptionHandlerOptions,
) => blocks.subscription<AssetRecordChangedSubscription, AssetRecordChangedSubscriptionVariables>(Gql.AssetRecordChangedDocument, resolver, options)

import type { PgExecutor } from 'postgraphile/@dataplan/pg'

import {
  type AssetMimeType,
  assetMimeEntry,
  assetMimeTypesMatching,
} from '@rblocks/core/cms/assets'
import { ErrorCode } from '@rblocks/core/errors'
import { sideEffectWithPgClient } from 'postgraphile/@dataplan/pg'
import { constant, lambda, SafeError, type Step } from 'postgraphile/grafast'
import { extendSchema, wrapPlans } from 'postgraphile/utils'

import type {
  CreateAvatarUploadInput,
  MutationCreateAvatarUploadArgs,
  MutationFinalizeAvatarUploadArgs,
} from '#gql-types.js'
import type { TypedFieldArgs } from '#pg/types.js'

import { config } from '#config.js'
import { getStorage, storageUploadContentType } from '#lib/storage/index.js'
import { avatarsEnabled, avatarUrl } from '#lib/users/avatar-url.js'

import {
  declaredUploadSize,
  tooLargeError,
  uploadStateError,
} from '../assets/validation.js'
import { userAssetsTypeDefs } from './user-assets.typedefs.js'

const AVATAR_TYPES = assetMimeTypesMatching(['image/*'])

const PENDING_TTL_SECONDS = 3600

function assertAvatarsEnabled() {
  if (!avatarsEnabled()) {
    throw new SafeError(
      'Profile pictures need object storage and the image proxy on this server.',
      { code: ErrorCode.StorageNotConfigured },
    )
  }
}

function validateAvatarUpload(input: CreateAvatarUploadInput) {
  const contentType = input.contentType.toLowerCase()
  const entry = assetMimeEntry(contentType)
  if (!entry || !AVATAR_TYPES.includes(contentType as AssetMimeType)) {
    throw new SafeError(
      `File type ${input.contentType} is not accepted for profile pictures.`,
      { code: ErrorCode.AssetMimeForbidden },
    )
  }
  return {
    contentType,
    extension: entry.extension,
    sizeBytes: declaredUploadSize(input.sizeBytes, config.AVATAR_MAX_BYTES),
  }
}

function createAvatarUploadPlan(executor: PgExecutor) {
  return (
    _$root: Step,
    fieldArgs: TypedFieldArgs<MutationCreateAvatarUploadArgs>,
  ) =>
    sideEffectWithPgClient(
      executor,
      fieldArgs.getRaw('input'),
      async (client, input) => {
        assertAvatarsEnabled()
        const { contentType, extension, sizeBytes } =
          validateAvatarUpload(input)
        const { rows } = await client.query<{
          id: string
          storage_key: string
        }>({
          text: `select id, storage_key from app_private.begin_user_asset_upload('avatar', $1, $2, $3, $4)`,
          values: [contentType, extension, sizeBytes, PENDING_TTL_SECONDS],
        })
        const row = rows[0]!
        const presigned = await getStorage().presignUpload(
          row.storage_key,
          storageUploadContentType(contentType),
          sizeBytes,
        )
        return {
          userAssetId: row.id,
          method: presigned.method,
          url: presigned.url,
          headers: presigned.headers,
        }
      },
    )
}

function finalizeAvatarUploadPlan(executor: PgExecutor) {
  return (
    _$root: Step,
    fieldArgs: TypedFieldArgs<MutationFinalizeAvatarUploadArgs>,
  ) =>
    sideEffectWithPgClient(
      executor,
      fieldArgs.getRaw('userAssetId'),
      async (client, userAssetId) => {
        assertAvatarsEnabled()
        const { rows } = await client.query<{
          storage_key: string
          state: 'pending' | 'ready'
        }>({
          text: 'select storage_key, state from app_public.user_asset where id = $1',
          values: [userAssetId],
        })
        const upload = rows[0]
        if (!upload) throw uploadStateError()
        if (upload.state === 'ready') return { image: avatarUrl(userAssetId) }
        const stat = await getStorage().head(upload.storage_key)
        if (!stat || stat.size === 0) throw uploadStateError()
        if (stat.size > config.AVATAR_MAX_BYTES) {
          throw tooLargeError(config.AVATAR_MAX_BYTES)
        }
        await client.query({
          text: 'select app_private.finish_user_asset_upload($1, $2)',
          values: [userAssetId, stat.size],
        })
        return { image: avatarUrl(userAssetId) }
      },
    )
}

export const UserAssetsPlugin = extendSchema((build) => {
  const resource = build.input.pgRegistry.pgResources['user_asset']
  if (!resource) throw new Error('pgResource missing for user_asset')
  const executor = resource.executor
  const enabled = avatarsEnabled()

  return {
    typeDefs: userAssetsTypeDefs,
    objects: {
      Query: {
        plans: {
          avatarUploadConfig: () =>
            constant({
              enabled,
              maxBytes: config.AVATAR_MAX_BYTES,
              acceptedTypes: AVATAR_TYPES,
            }),
        },
      },
      Mutation: {
        plans: {
          createAvatarUpload: createAvatarUploadPlan(executor),
          finalizeAvatarUpload: finalizeAvatarUploadPlan(executor),
        },
      },
    },
  }
}, 'UserAssetsPlugin')

const pictureUrl = (plan: () => Step | null) =>
  lambda(plan() as Step<string | null>, avatarUrl, true)

/** Turns the picture id stored as a user's `image` into its public URL. */
export const AvatarUrlPlugin = wrapPlans({
  Query: { currentUserImage: pictureUrl },
  UserProfile: { image: pictureUrl },
  ManagedUser: { image: pictureUrl },
})

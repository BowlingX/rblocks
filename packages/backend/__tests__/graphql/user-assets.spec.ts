import { beforeAll, describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { graphql } from '#gql/gql.js'

import {
  becomeUser,
  openOwnerClient,
  withRootDb,
} from '../helpers/pg-session.js'
import {
  ensureTestBucket,
  fixtureBytes,
  objectDeletionQueued,
} from '../helpers/storage.js'
import {
  authedPost,
  errorCode,
  getTestApp,
  getTestAuth,
  runAuthenticatedGraphQLQuery,
  setup,
  setUserRole,
  signedInUser,
} from '../helpers/utils.js'

setup()

const CreateAvatarUploadMutation = graphql(`
  mutation CreateAvatarUpload($input: CreateAvatarUploadInput!) {
    createAvatarUpload(input: $input) {
      userAssetId
      method
      url
      headers
    }
  }
`)

const FinalizeAvatarUploadMutation = graphql(`
  mutation FinalizeAvatarUpload($userAssetId: UUID!) {
    finalizeAvatarUpload(userAssetId: $userAssetId) {
      image
    }
  }
`)

const ManagedUserImageQuery = graphql(`
  query ManagedUserImage($rowId: String!) {
    managedUser(rowId: $rowId) {
      image
    }
  }
`)

const CurrentUserImageQuery = graphql(`
  query CurrentUserImage {
    currentUserImage
  }
`)

const RemoveAvatarMutation = graphql(`
  mutation RemoveAvatar {
    removeAvatar(input: {}) {
      result
    }
  }
`)

async function createUpload(
  headers: Headers,
  bytes: Buffer,
  contentType: string,
) {
  const created = await runAuthenticatedGraphQLQuery(
    CreateAvatarUploadMutation,
    headers,
    { input: { contentType, sizeBytes: String(bytes.length) } },
  )
  expect(created.errors).toBeUndefined()
  return created.data!.createAvatarUpload!
}

async function uploadAvatar(
  headers: Headers,
  fixture = 'tiny.png',
  contentType = 'image/png',
) {
  const bytes = await fixtureBytes(fixture)
  const upload = await createUpload(headers, bytes, contentType)
  const put = await fetch(upload.url, {
    method: upload.method,
    headers: upload.headers as Record<string, string>,
    body: new Uint8Array(bytes),
  })
  expect(put.ok).toBe(true)
  const finalized = await runAuthenticatedGraphQLQuery(
    FinalizeAvatarUploadMutation,
    headers,
    { userAssetId: upload.userAssetId },
  )
  expect(finalized.errors).toBeUndefined()
  return {
    userAssetId: upload.userAssetId,
    image: finalized.data!.finalizeAvatarUpload!.image,
  }
}

async function storedUser(userId: string) {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query<{
    name: string
    image: string | null
  }>(`select name, image from app_auth."user" where id = $1`, [userId])
  return rows[0]
}

async function userAssetRows(userId: string) {
  await using owner = await openOwnerClient()
  const { rows } = await owner.client.query<{ id: string; state: string }>(
    `select id, state from app_public.user_asset where user_id = $1`,
    [userId],
  )
  return rows
}

const deletionKey = (userAssetId: string) =>
  `delete-user-asset-object:${userAssetId}`

describe('avatar uploads', () => {
  beforeAll(async () => {
    await ensureTestBucket()
  })

  test('only the picture id is stored; clients get its public URL', async () => {
    const { userId, headers } = await signedInUser('avatar')
    const ownImage = async () =>
      (await runAuthenticatedGraphQLQuery(CurrentUserImageQuery, headers)).data!
        .currentUserImage
    expect(await ownImage()).toBeNull()
    const { userAssetId, image } = await uploadAvatar(headers)

    expect(image).toBe(
      new URL(`/api/avatars/${userAssetId}`, config.AUTH_AUDIENCE).href,
    )
    expect(await ownImage()).toBe(image)
    expect((await storedUser(userId))?.image).toBe(userAssetId)
    const session = await getTestAuth().api.getSession({ headers })
    expect(session?.user.image).toBe(image)
    await setUserRole(userId, 'admin')
    const managed = await runAuthenticatedGraphQLQuery(
      ManagedUserImageQuery,
      headers,
      { rowId: userId },
    )
    expect(managed.data!.managedUser!.image).toBe(image)

    const served = await getTestApp().request(new URL(image).pathname)
    expect(served.status).toBe(200)
    expect(served.headers.get('content-type')).toBe('image/webp')
  })

  test('vector pictures are served rasterized', async () => {
    const { headers } = await signedInUser('avatar')
    const { image } = await uploadAvatar(headers, 'tiny.svg', 'image/svg+xml')

    const served = await getTestApp().request(new URL(image).pathname)
    expect(served.headers.get('content-type')).toBe('image/webp')
  })

  test('a new upload replaces the previous picture and its object', async () => {
    const { userId, headers } = await signedInUser('avatar')
    const first = await uploadAvatar(headers)
    const second = await uploadAvatar(headers)

    expect(second.image).not.toBe(first.image)
    expect((await storedUser(userId))?.image).toBe(second.userAssetId)
    expect(await objectDeletionQueued(deletionKey(first.userAssetId))).toBe(
      true,
    )
    expect(await userAssetRows(userId)).toEqual([
      { id: second.userAssetId, state: 'ready' },
    ])
  })

  test('removing the picture clears it and deletes the object', async () => {
    const { userId, headers } = await signedInUser('avatar')
    const { userAssetId, image } = await uploadAvatar(headers)

    const removed = await runAuthenticatedGraphQLQuery(
      RemoveAvatarMutation,
      headers,
    )
    expect(removed.data!.removeAvatar!.result).toBe(true)
    expect((await storedUser(userId))?.image).toBeNull()
    expect(await objectDeletionQueued(deletionKey(userAssetId))).toBe(true)
    expect((await getTestApp().request(new URL(image).pathname)).status).toBe(
      404,
    )
  })

  test('another user can neither finish nor remove the picture', async () => {
    const owner = await signedInUser('avatar')
    const other = await signedInUser('avatar')
    const { userAssetId } = await uploadAvatar(owner.headers)
    const pending = await createUpload(
      owner.headers,
      await fixtureBytes('tiny.png'),
      'image/png',
    )

    const finalized = await runAuthenticatedGraphQLQuery(
      FinalizeAvatarUploadMutation,
      other.headers,
      { userAssetId: pending.userAssetId },
    )
    expect(errorCode(finalized.errors)).toBe('ASSET_UPLOAD_STATE')
    const removed = await runAuthenticatedGraphQLQuery(
      RemoveAvatarMutation,
      other.headers,
    )
    expect(removed.data!.removeAvatar!.result).toBe(false)
    expect((await storedUser(owner.userId))?.image).toBe(userAssetId)
  })

  test('refuses files that are not images', async () => {
    const { headers } = await signedInUser('avatar')
    const created = await runAuthenticatedGraphQLQuery(
      CreateAvatarUploadMutation,
      headers,
      { input: { contentType: 'application/pdf', sizeBytes: '100' } },
    )
    expect(errorCode(created.errors)).toBe('ASSET_MIME_FORBIDDEN')
  })

  test('refuses files above the size limit', async () => {
    const { headers } = await signedInUser('avatar')
    const created = await runAuthenticatedGraphQLQuery(
      CreateAvatarUploadMutation,
      headers,
      {
        input: {
          contentType: 'image/png',
          sizeBytes: String(config.AVATAR_MAX_BYTES + 1),
        },
      },
    )
    expect(errorCode(created.errors)).toBe('ASSET_TOO_LARGE')
  })

  test.each([
    `select app_private.begin_user_asset_upload('avatar', 'image/png', 'png', 100, 60)`,
    'select app_public.remove_avatar()',
  ])('OAuth tokens cannot change the picture: %s', async (sql) => {
    await withRootDb(async (client) => {
      await becomeUser(client, 'avatar-token-user', 'token@example.com')
      await client.query(
        `select set_config('jwt.claims.client_id', 'some-client', true)`,
      )
      await expect(client.query(sql)).rejects.toMatchObject({ code: '42501' })
    })
  })

  test('a new upload replaces the unfinished one', async () => {
    const { userId, headers } = await signedInUser('avatar')
    const bytes = await fixtureBytes('tiny.png')
    const abandoned = await createUpload(headers, bytes, 'image/png')
    const current = await createUpload(headers, bytes, 'image/png')

    expect(await userAssetRows(userId)).toEqual([
      { id: current.userAssetId, state: 'pending' },
    ])
    expect(await objectDeletionQueued(deletionKey(abandoned.userAssetId))).toBe(
      true,
    )
  })

  test('finishing an upload twice returns the same picture', async () => {
    const { headers } = await signedInUser('avatar')
    const { userAssetId, image } = await uploadAvatar(headers)

    const again = await runAuthenticatedGraphQLQuery(
      FinalizeAvatarUploadMutation,
      headers,
      { userAssetId },
    )
    expect(again.data!.finalizeAvatarUpload!.image).toBe(image)
  })
})

describe('profile updates', () => {
  const PATH = '/api/auth/update-user'

  test('the picture cannot be set directly', async () => {
    const { userId, headers } = await signedInUser('avatar')
    const res = await authedPost(headers, PATH, {
      image: 'https://tracker.example.com/pixel.png',
    })
    expect(res.status).toBe(400)
    expect((await storedUser(userId))?.image).toBeNull()
  })

  test('the name is trimmed', async () => {
    const { userId, headers } = await signedInUser('avatar')
    const res = await authedPost(headers, PATH, { name: '  Ada Lovelace  ' })
    expect(res.status).toBe(200)
    expect((await storedUser(userId))?.name).toBe('Ada Lovelace')
  })

  test('an empty or overlong name is refused', async () => {
    const { headers } = await signedInUser('avatar')
    const empty = await authedPost(headers, PATH, { name: '   ' })
    expect(empty.status).toBe(400)
    const long = await authedPost(headers, PATH, { name: 'a'.repeat(101) })
    expect(long.status).toBe(400)
  })
})

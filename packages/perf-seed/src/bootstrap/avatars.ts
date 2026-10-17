import type { Faker } from '@faker-js/faker'

import sharp from 'sharp'

import type { Api } from '#api.js'
import type { SeedActor } from '#db.js'

import { graphql } from '#gql/gql.js'

import { putPresigned } from './put.js'

const CreateAvatarUpload = graphql(`
  mutation SeedCreateAvatarUpload($input: CreateAvatarUploadInput!) {
    createAvatarUpload(input: $input) {
      userAssetId
      method
      url
      headers
    }
  }
`)

const FinalizeAvatarUpload = graphql(`
  mutation SeedFinalizeAvatarUpload($id: UUID!) {
    finalizeAvatarUpload(userAssetId: $id) {
      image
    }
  }
`)

function avatar(faker: Faker) {
  const [from, to] = [faker.color.rgb(), faker.color.rgb()]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <circle cx="256" cy="200" r="96" fill="#ffffff" fill-opacity="0.85"/>
  <ellipse cx="256" cy="470" rx="170" ry="140" fill="#ffffff" fill-opacity="0.85"/>
</svg>`
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer()
}

/** Most of the team set a profile picture through the avatar upload. */
export async function uploadAvatars(
  api: Api,
  users: readonly SeedActor[],
  faker: Faker,
) {
  for (const user of users.filter(() => faker.datatype.boolean(0.7))) {
    const bytes = await avatar(faker)
    const run = api.as(user)
    const { createAvatarUpload } = await run(CreateAvatarUpload, {
      input: { contentType: 'image/jpeg', sizeBytes: String(bytes.length) },
    })
    await putPresigned(createAvatarUpload!, bytes)
    await run(FinalizeAvatarUpload, { id: createAvatarUpload!.userAssetId })
  }
}

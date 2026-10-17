import type { Api } from '#api.js'
import type { SeedActor } from '#db.js'

import { fakerFor } from '#random.js'

import { uploadAvatars } from './avatars.js'
import { sampleFiles } from './images.js'
import { uploadOriginals } from './originals.js'
import { createMcpClient, inviteUsers, signIn } from './users.js'

const FOUNDING_ROLES = [
  'admin',
  'publisher',
  'publisher',
  'user',
  'user',
  'user',
  'publisher',
  'user',
  'user',
  'admin',
  'user',
  'publisher',
  'user',
  'user',
] as const

const SAMPLE_IMAGES = 20

/** The rasters plus the logo and the fact sheet. */
export const ORIGINAL_COUNT = SAMPLE_IMAGES + 2

/** The founding team, an MCP connector some of them use, and the asset originals. */
export async function bootstrap(api: Api, admin: SeedActor, seed: number) {
  const team = await inviteUsers(
    api,
    admin,
    FOUNDING_ROLES,
    fakerFor(seed, 'team'),
  )
  await signIn(team, fakerFor(seed, 'sign-in'))
  await uploadAvatars(api, team, fakerFor(seed, 'avatars'))
  const consenting = team.filter((_, i) => i % 3 === 1)
  const mcpClientId = await createMcpClient(team[0]!, consenting)
  const files = await sampleFiles(SAMPLE_IMAGES, fakerFor(seed, 'images'))
  const originals = await uploadOriginals(api, team, files)
  return {
    team,
    mcp: {
      clientId: mcpClientId,
      consenting: new Set(consenting.map((user) => user.userId)),
    },
    originals,
  }
}

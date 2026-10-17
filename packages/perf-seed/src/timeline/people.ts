import { times } from '#arrays.js'
import { inviteUsers, signIn } from '#bootstrap/users.js'
import { graphql } from '#gql/gql.js'
import { daysFromNow } from '#time.js'

import type { World } from './world.js'

const SetRole = graphql(`
  mutation SeedSetUserRole($input: SetUserRoleInput!) {
    setUserRole(input: $input) {
      clientMutationId
    }
  }
`)

const BanUser = graphql(`
  mutation SeedBanUser($input: BanUserInput!) {
    banUser(input: $input) {
      clientMutationId
    }
  }
`)

function adminOf(world: World) {
  return world.team.find((actor) => actor.role === 'admin')!
}

/** New colleagues are invited; most sign in, the rest leave the invitation open. */
export async function inviteMembers(world: World, count: number) {
  const roles = times(count, () =>
    world.faker.helpers.arrayElement([
      'user',
      'user',
      'user',
      'publisher',
    ] as const),
  )
  const invited = await inviteUsers(
    world.api,
    adminOf(world),
    roles,
    world.faker,
    1000 + world.next() * 100,
  )
  const joined = invited.filter(() => world.faker.datatype.boolean(0.8))
  if (joined.length > 0) await signIn(joined, world.faker)
  world.team.push(...joined)
}

/** An editor gets promoted, another is banned for a while and leaves the rotation. */
export async function adminActions(world: World) {
  const run = world.api.as(adminOf(world))
  const editors = world.team.filter((actor) => actor.role === 'user')
  const [promoted, banned] = world.faker.helpers.arrayElements(editors, 2)
  if (promoted) {
    await run(SetRole, {
      input: { pUserId: promoted.userId, pRole: 'publisher' },
    })
    promoted.role = 'publisher'
  }
  if (banned) {
    await run(BanUser, {
      input: {
        pUserId: banned.userId,
        pReason: 'Account review',
        pExpiresAt: daysFromNow(30),
      },
    })
    world.team.splice(world.team.indexOf(banned), 1)
  }
}

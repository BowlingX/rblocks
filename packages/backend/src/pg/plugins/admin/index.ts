import type { PgSelectSingleStep } from 'postgraphile/@dataplan/pg'

import { access, lambda, type Step } from 'postgraphile/grafast'
import { extendSchema } from 'postgraphile/utils'

import { providerCallbackUrl } from '#lib/sso/oidc-config.js'

import { adminTypeDefs } from './admin.typedefs.js'
import { clientMutations } from './clients.js'
import { createWithAdmin } from './context.js'
import { providerMutations } from './providers.js'
import { userMutations } from './users.js'

export const AdminPlugin = extendSchema((build) => {
  const resources = build.input.pgRegistry.pgResources
  const managedUser = resources['managed_user']
  const identityProvider = resources['identity_provider']
  const managedClient = resources['managed_oauth_client']
  if (!managedUser || !identityProvider || !managedClient) {
    throw new Error('pgResource missing for the admin views')
  }
  const withAdmin = createWithAdmin(managedUser.executor)

  return {
    typeDefs: adminTypeDefs,
    objects: {
      IdentityProvider: {
        plans: {
          callbackUrl($provider: PgSelectSingleStep) {
            return lambda(
              $provider.get('provider_id') as Step<string>,
              providerCallbackUrl,
            )
          },
        },
      },
      InviteUserPayload: {
        plans: {
          user($payload: Step<{ userId: string }>) {
            return managedUser.get({ id: access($payload, 'userId') })
          },
        },
      },
      IdentityProviderPayload: {
        plans: {
          identityProvider($payload: Step<{ id: string }>) {
            return identityProvider.get({ id: access($payload, 'id') })
          },
        },
      },
      OauthClientSecretPayload: {
        plans: {
          client($payload: Step<{ clientId: string }>) {
            return managedClient.get({
              client_id: access($payload, 'clientId'),
            })
          },
        },
      },
      OauthClientPayload: {
        plans: {
          client($payload: Step<{ clientId: string }>) {
            return managedClient.get({
              client_id: access($payload, 'clientId'),
            })
          },
        },
      },
      Mutation: {
        plans: {
          ...userMutations(withAdmin),
          ...providerMutations(withAdmin),
          ...clientMutations(withAdmin),
        },
      },
    },
  }
})

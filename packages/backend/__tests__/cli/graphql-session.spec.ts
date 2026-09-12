import { expect, test } from 'vitest'

import { withGraphql } from '#cli/lib/graphql.js'
import { graphql } from '#gql/gql.js'

import { uniqueId } from '../helpers/utils.js'

const CreateClient = graphql(`
  mutation CliCreateOauthClient($input: OauthClientInput!) {
    createOauthClient(input: $input) {
      clientSecret
      client {
        clientId
        kind
      }
    }
  }
`)

const ReadClient = graphql(`
  query CliReadOauthClient($clientId: String!) {
    managedOauthClients(condition: { clientId: $clientId }) {
      nodes {
        clientId
      }
    }
  }
`)

const DeleteClient = graphql(`
  mutation CliDeleteOauthClient($clientId: String!) {
    deleteOauthClient(input: { pClientId: $clientId }) {
      result
    }
  }
`)

const CreateReservedProvider = graphql(`
  mutation CliCreateReservedProvider($input: IdentityProviderConfigInput!) {
    createIdentityProvider(input: $input) {
      identityProvider {
        id
      }
    }
  }
`)

const clientId = uniqueId('cli-seam')

test('the CLI session drives the admin API in-process', () =>
  withGraphql(async (run) => {
    const created = await run(CreateClient, {
      input: { kind: 'machine', clientId },
    })
    expect(created.createOauthClient?.client).toEqual({
      clientId,
      kind: 'machine',
    })
    expect(created.createOauthClient?.clientSecret).toBeTruthy()

    const read = await run(ReadClient, { clientId })
    expect(read.managedOauthClients?.nodes).toEqual([{ clientId }])

    await expect(
      run(CreateReservedProvider, {
        input: {
          providerId: 'credential',
          displayName: 'X',
          issuer: 'https://idp.example.com',
          clientId: 'c',
        },
      }),
    ).rejects.toThrow('providerId')

    const deleted = await run(DeleteClient, { clientId })
    expect(deleted.deleteOauthClient?.result).toBe(true)
  }))

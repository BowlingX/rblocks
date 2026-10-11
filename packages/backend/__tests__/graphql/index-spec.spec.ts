import { buildContentIndexSpec } from '@rblocks/core/cms/index-spec'
import { field } from '@rblocks/core/schema'
import { expect, test } from 'vitest'
import * as z from 'zod'

import { graphql } from '#gql/gql.js'
import { HOST_APP_CLIENT_SCOPES } from '#lib/oauth-scopes.js'

import {
  errorCode,
  runAuthenticatedGraphQLQuery,
  serviceBearerHeaders,
  setup,
} from '../helpers/utils.js'

setup()

const SyncMutation = graphql(`
  mutation SyncIndexSpec($spec: JSON!) {
    syncContentIndexSpec(input: { spec: $spec }) {
      changed
    }
  }
`)

test('syncs a valid spec for a schema:sync client and refuses anything else', async () => {
  const spec = buildContentIndexSpec({
    components: { hero: { props: z.object({ title: field.string() }) } },
  })
  const headers = await serviceBearerHeaders(HOST_APP_CLIENT_SCOPES)
  try {
    const synced = await runAuthenticatedGraphQLQuery(SyncMutation, headers, {
      spec,
    })
    expect(synced.data).toEqual({ syncContentIndexSpec: { changed: 1 } })

    const invalid = await runAuthenticatedGraphQLQuery(SyncMutation, headers, {
      spec: { version: 2 },
    })
    expect(errorCode(invalid.errors)).toBe('INVALID_INPUT')

    const unscoped = await runAuthenticatedGraphQLQuery(
      SyncMutation,
      await serviceBearerHeaders(),
      { spec },
    )
    expect(errorCode(unscoped.errors)).toBe('FORBIDDEN')
  } finally {
    await runAuthenticatedGraphQLQuery(SyncMutation, headers, {
      spec: buildContentIndexSpec({}),
    })
  }
})

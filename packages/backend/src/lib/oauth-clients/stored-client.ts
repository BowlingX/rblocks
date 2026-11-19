import type { AuthContext } from '@better-auth/core'

/** The stored client row; `getClient` would also re-run client discovery, fetching a CIMD document on every call. */
export function storedOAuthClient<Row = Record<string, unknown>>(
  { adapter }: AuthContext,
  clientId: string | null,
) {
  return clientId
    ? adapter.findOne<Row>({
        model: 'oauthClient',
        where: [{ field: 'clientId', value: clientId }],
      })
    : null
}

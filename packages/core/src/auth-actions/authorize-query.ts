/**
 * The authorization request re-issued for `scopes`, or null when it already asks
 * for all of them. Consent only accepts scopes of the signed request, so granting
 * more takes a request the provider signs anew.
 */
export function widenedAuthorizeQuery(
  oauthQuery: string,
  scopes: readonly string[],
) {
  const params = new URLSearchParams(oauthQuery)
  const requested = new Set((params.get('scope') ?? '').split(' '))
  if (new Set(scopes).isSubsetOf(requested)) return null
  params.set('scope', scopes.join(' '))
  params.set('prompt', 'consent')
  return params.toString()
}

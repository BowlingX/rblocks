export async function register() {
  if (process.env['NEXT_RUNTIME'] !== 'nodejs') return

  const [{ registerCacheInvalidations }, { serverConfig }] = await Promise.all([
    import('@rblocks/core/cms/cache-invalidation'),
    import('./src/config'),
  ])

  registerCacheInvalidations({
    graphqlUrl: serverConfig.BLOCKS_GRAPHQL_URL,
    authUrl: serverConfig.BLOCKS_AUTH_URL,
    clientId: serverConfig.BLOCKS_OAUTH_CLIENT_ID,
    clientSecret: serverConfig.BLOCKS_OAUTH_CLIENT_SECRET,
    revalidateUrl: new URL(
      '/api/revalidate',
      serverConfig.BLOCKS_SELF_URL,
    ).toString(),
    revalidateSecret: serverConfig.BLOCKS_REVALIDATE_SECRET,
  })
}

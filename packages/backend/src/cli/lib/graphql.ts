import type { TypedDocumentNode } from '@graphql-typed-document-node/core'
import type { GraphQLFormattedError } from 'postgraphile/graphql'

import { asCliError } from './errors.js'

export type RunGraphql = <TData, TVariables>(
  document: TypedDocumentNode<TData, TVariables>,
  variables?: TVariables,
) => Promise<TData>

/**
 * Runs GraphQL against the schema in-process, as an administrator that is not a
 * user account, so the CLI drives exactly the operations the editor does.
 */
export async function withGraphql<T>(body: (run: RunGraphql) => Promise<T>) {
  const [
    { postgraphile },
    grafast,
    graphql,
    { createPreset },
    { cliPgSettings },
    { auth },
    { pool, authPool },
    { releasePgl },
  ] = await Promise.all([
    import('postgraphile'),
    import('postgraphile/grafast'),
    import('postgraphile/graphql'),
    import('#pg/graphile-config.js'),
    import('#pg/pg-settings.js'),
    import('#lib/auth.js'),
    import('#pg/pool.js'),
    import('#pg/release.js'),
  ])
  const pgl = postgraphile(createPreset(pool, auth, authPool, cliPgSettings()))
  const [schema, resolvedPreset] = await Promise.all([
    pgl.getSchema(),
    pgl.getResolvedPreset(),
  ])

  const run = async <TData, TVariables>(
    document: TypedDocumentNode<TData, TVariables>,
    variables?: TVariables,
  ): Promise<TData> => {
    // `execute` does not validate, so an unchecked document would reach the
    // resolvers with its arguments unconverted.
    const invalid = graphql.validate(schema, document)
    if (invalid.length > 0) throw asCliError(invalid)
    const args = await grafast.hookArgs({
      schema,
      document,
      variableValues: variables as Record<string, unknown>,
      resolvedPreset,
      requestContext: {},
    })
    const result = (await grafast.execute(args)) as {
      data?: TData
      errors?: GraphQLFormattedError[]
    }
    if (result.errors?.length) throw asCliError(result.errors)
    return result.data as TData
  }

  try {
    return await body(run)
  } finally {
    await releasePgl(pgl, [pool, authPool])
  }
}

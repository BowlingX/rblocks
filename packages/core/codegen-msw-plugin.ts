import { plugin as mswPlugin } from '@graphql-codegen/typescript-msw'
import { Kind } from 'graphql'

type Documents = Parameters<typeof mswPlugin>[1]
type Output = Exclude<Awaited<ReturnType<typeof mswPlugin>>, string>

const IMPORTS = [
  "import { graphql, type GraphQLResponseResolver, type GraphQLSubscriptionHandlerOptions, type GraphQLSubscriptionResolver } from 'msw/graphql'",
  "import type { RequestHandlerOptions } from 'msw'",
]

function subscriptionsOf(documents: Documents) {
  return documents
    .flatMap((file) => file.document?.definitions ?? [])
    .flatMap((definition) =>
      definition.kind === Kind.OPERATION_DEFINITION &&
      definition.operation === 'subscription' &&
      definition.name
        ? [definition.name.value]
        : [],
    )
}

function subscriptionMock(name: string, link: string) {
  const types = `${name}Subscription, ${name}SubscriptionVariables`
  const suffix = link[0]!.toUpperCase() + link.slice(1)
  return `export const mock${name}Subscription${suffix} = (
  resolver: GraphQLSubscriptionResolver<${types}>,
  options?: GraphQLSubscriptionHandlerOptions,
) => ${link}.subscription<${types}>('${name}', resolver, options)
`
}

/** `typescript-msw` for msw 3: imports from its entrypoints, and mocks subscriptions over the link too. */
export const plugin: typeof mswPlugin = async (
  schema,
  documents,
  config,
  info,
) => {
  const { content } = (await mswPlugin(
    schema,
    documents,
    config,
    info,
  )) as Output
  const link = config.link?.name ?? 'graphql'
  const subscriptions = subscriptionsOf(documents).map((name) =>
    subscriptionMock(name, link),
  )
  return { prepend: IMPORTS, content: [content, ...subscriptions].join('\n') }
}

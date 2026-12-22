import { NoSchemaIntrospectionCustomRule } from 'postgraphile/graphql'

/** Refuses queries that read the schema, over HTTP and WebSocket. */
export const NoIntrospectionPlugin: GraphileConfig.Plugin = {
  name: 'NoIntrospectionPlugin',
  grafserv: {
    middleware: {
      setPreset(next, event) {
        event.validationRules.push(NoSchemaIntrospectionCustomRule)
        return next()
      },
    },
  },
}

declare global {
  namespace GraphileBuild {
    interface BehaviorStrings {
      listPageArgs: true
    }
  }
}

/** `@behavior -listPageArgs` drops the generic list `first` and `offset` from self-paging functions. */
export const ListPageArgsPlugin: GraphileConfig.Plugin = {
  name: 'ListPageArgsPlugin',
  version: '0.0.1',
  after: ['PgFirstLastBeforeAfterArgsPlugin'],
  schema: {
    behaviorRegistry: {
      add: {
        listPageArgs: {
          description:
            'on a resource listed as a plain list, add `first` and `offset`',
          entities: ['pgResource'],
        },
      },
    },
    entityBehavior: {
      pgResource: 'listPageArgs',
    },
    hooks: {
      GraphQLObjectType_fields_field_args(args, build, context) {
        const { isPgFieldSimpleCollection, pgFieldResource } = context.scope
        if (
          !isPgFieldSimpleCollection ||
          !pgFieldResource ||
          build.behavior.pgResourceMatches(pgFieldResource, 'listPageArgs')
        ) {
          return args
        }
        const { first: _first, offset: _offset, ...rest } = args
        return rest
      },
    },
  },
}

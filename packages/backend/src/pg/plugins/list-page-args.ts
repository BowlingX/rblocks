declare global {
  namespace GraphileBuild {
    interface BehaviorStrings {
      listPageArgs: true
    }
  }
}

/** Lets a set-returning function that pages itself opt out of the generic list `first` and `offset` with `@behavior -listPageArgs`. */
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

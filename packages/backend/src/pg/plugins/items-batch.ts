import type { PgResource } from 'postgraphile/@dataplan/pg'
import type { Step } from 'postgraphile/grafast'

import { access, each, object } from 'postgraphile/grafast'

import type { TypedFieldArgs } from '#pg/types.js'

import { cappedList } from './collections/capped-list.js'

const QUERIES_MAX = 100

interface BatchArgs {
  queries: unknown[]
  published?: boolean | null
}

interface ItemsBatchConfig {
  resource: string
  field: string
  entry: string
  args: readonly string[]
  tooMany: string
}

/** Plans of a batch field reading up to 100 pages of `resource` in one SQL statement, answered in read order; each read key fills parameter `p_<key>`, `published` applies to every read. */
export function itemsBatchPlans(
  build: GraphileBuild.Build,
  { resource: name, field, entry, args, tooMany }: ItemsBatchConfig,
) {
  const resource = build.input.pgRegistry.pgResources[name] as
    | PgResource
    | undefined
  if (!resource) throw new Error(`pgResource missing for ${name}`)
  const parameter = ($step: Step, key: string) => {
    const sqlName = `p_${key}`
    const found = resource.parameters?.find((p) => p.name === sqlName)
    if (!found) throw new Error(`${name} has no parameter ${sqlName}`)
    return { step: access($step, key), pgCodec: found.codec, name: sqlName }
  }
  return {
    Query: {
      plans: {
        [field](_$root: Step, fieldArgs: TypedFieldArgs<BatchArgs>) {
          const $queries = cappedList(
            fieldArgs.getRaw('queries'),
            QUERIES_MAX,
            tooMany,
          )
          const $published = fieldArgs.getRaw('published')
          return each($queries, ($query) =>
            object({ query: $query, published: $published }),
          )
        },
      },
    },
    [entry]: {
      plans: {
        items($entry: Step) {
          const $query = access($entry, 'query')
          return resource.execute([
            parameter($entry, 'published'),
            ...args.map((key) => parameter($query, key)),
          ])
        },
      },
    },
  }
}

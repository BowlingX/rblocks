import { listOfCodec, type PgCodec } from 'postgraphile/@dataplan/pg'
import { gatherConfig } from 'postgraphile/graphile-build'
import { sql } from 'postgraphile/pg-sql2'

const tsvectorCodec = {
  name: 'tsvector',
  sqlType: sql`tsvector`,
  toPg: (value: string) => value,
  fromPg: (value: string) => value,
  executor: null,
  attributes: undefined,
} as unknown as PgCodec<
  string,
  undefined,
  string,
  string,
  undefined,
  undefined,
  undefined
>

const tsvectorArrayCodec: PgCodec = listOfCodec(tsvectorCodec)

/**
 * Teaches the introspection pipeline about `pg_catalog.tsvector` so tables
 * with trigger-maintained search columns (hidden via attribute behaviors)
 * introspect cleanly instead of logging a missing-codec error.
 */
export const TsvectorCodecPlugin: GraphileConfig.Plugin = {
  name: 'TsvectorCodecPlugin',
  version: '0.0.1',
  gather: gatherConfig({
    hooks: {
      pgCodecs_findPgCodec(_info, event) {
        if (event.pgCodec) return
        if (event.pgType.typname === 'tsvector') {
          event.pgCodec = tsvectorCodec
        } else if (event.pgType.typname === '_tsvector') {
          event.pgCodec = tsvectorArrayCodec
        }
      },
    },
  }),
}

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
 * Teaches the introspection pipeline about `pg_catalog.tsvector`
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
  schema: {
    hooks: {
      init(input, build) {
        const typeName = build.inflection.builtin('TsVector')
        build.registerScalarType(
          typeName,
          { pgCodec: tsvectorCodec },
          () => ({
            description: 'A PostgreSQL `tsvector` full-text search document.',
          }),
          'Adding "TsVector" scalar type from TsvectorCodecPlugin.',
        )
        build.setGraphQLTypeForPgCodec(tsvectorCodec, 'output', typeName)
        build.setGraphQLTypeForPgCodec(tsvectorCodec, 'input', typeName)
        return input
      },
    },
  },
}

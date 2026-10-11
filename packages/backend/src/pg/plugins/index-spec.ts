import type { Step } from 'postgraphile/grafast'

import { contentIndexSpecSchema } from '@rblocks/core/cms/index-spec'
import { sideEffectWithPgClient } from 'postgraphile/@dataplan/pg'
import { extendSchema, gql } from 'postgraphile/utils'

import type { TypedFieldArgs } from '#pg/types.js'

import { parse } from './validation.js'

export const IndexSpecPlugin = extendSchema((build) => {
  const document = build.input.pgRegistry.pgResources['document']
  if (!document) throw new Error('pgResource missing for document')

  return {
    typeDefs: gql`
      input SyncContentIndexSpecInput {
        """
        The spec \`buildContentIndexSpec\` derives from the app's schemas.
        """
        spec: JSON!
      }

      type SyncContentIndexSpecPayload {
        """
        How many component types, document types and collections changed; their content is reindexed in the background.
        """
        changed: Int!
      }

      extend type Mutation {
        """
        Stores the searchable and indexed paths of an app's schemas. Needs the \`schema:sync\` scope, which only machine clients hold.
        """
        syncContentIndexSpec(
          input: SyncContentIndexSpecInput!
        ): SyncContentIndexSpecPayload
      }
    `,
    objects: {
      Mutation: {
        plans: {
          syncContentIndexSpec(
            _$root: Step,
            fieldArgs: TypedFieldArgs<{ input: { spec: unknown } }>,
          ) {
            return sideEffectWithPgClient(
              document.executor,
              fieldArgs.getRaw('input'),
              async (client, input) => {
                const spec = parse(contentIndexSpecSchema, input.spec)
                const { rows } = await client.query<{ changed: number }>({
                  text: 'select app_private.sync_index_spec($1::jsonb) as changed',
                  values: [JSON.stringify(spec)],
                })
                return { changed: rows[0]!.changed }
              },
            )
          },
        },
      },
    },
  }
})

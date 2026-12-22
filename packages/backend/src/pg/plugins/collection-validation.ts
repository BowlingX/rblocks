import type { Step } from 'postgraphile/grafast'

import { sideEffectWithPgClient } from 'postgraphile/@dataplan/pg'
import { wrapPlans } from 'postgraphile/utils'

import type {
  CreateCollectionItemInput,
  RestoreCollectionItemInput,
  UpdateCollectionItemInput,
} from '#gql-types.js'
import type { TypedFieldArgs } from '#pg/types.js'

import { writeSchema } from './collections/write-schema.js'
import { parse } from './validation.js'

type WriteInput = Partial<
  CreateCollectionItemInput &
    UpdateCollectionItemInput &
    RestoreCollectionItemInput
>

/** Validates whole-item writes against the synced JSON Schema. */
export const CollectionValidationPlugin = wrapPlans(
  (build) => {
    const collection = build.input?.pgRegistry.pgResources['collection']
    if (!collection) throw new Error('pgResource missing for collection')

    const validated = (
      plan: () => Step | null,
      _$source: Step,
      fieldArgs: TypedFieldArgs<{ input: WriteInput }>,
    ) => {
      sideEffectWithPgClient(
        collection.executor,
        fieldArgs.getRaw('input'),
        async (client, input) => {
          if (input.pData === undefined || input.pData === null) return null
          const target = await writeSchema(client, {
            collection: input.pCollection,
            itemId: input.pId,
          })
          if (target) parse(target.schema, input.pData)
          return null
        },
      )
      return plan()
    }

    return {
      Mutation: {
        createCollectionItem: validated,
        updateCollectionItem: validated,
        restoreCollectionItem: validated,
      },
    }
  },
  { name: 'CollectionValidationPlugin' },
)

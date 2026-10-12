import type { PgClient } from 'postgraphile/@dataplan/pg'
import type { Step } from 'postgraphile/grafast'

import { sideEffectWithPgClient } from 'postgraphile/@dataplan/pg'
import { wrapPlans } from 'postgraphile/utils'
import * as z from 'zod'

import type {
  CreateCollectionItemInput,
  ImportCollectionItemsInput,
  RestoreCollectionItemInput,
  UpdateCollectionItemInput,
} from '#gql-types.js'
import type { TypedFieldArgs } from '#pg/types.js'

import { parse } from './validation.js'

type WriteInput = Partial<
  CreateCollectionItemInput &
    UpdateCollectionItemInput &
    RestoreCollectionItemInput &
    ImportCollectionItemsInput
>

const schemas = new Map<string, { hash: string; schema: z.ZodType }>()

async function schemaFor(client: PgClient, input: WriteInput) {
  const { rows } = await client.query<{ name: string; hash: string }>({
    text: `select c.name, c.data_schema_hash as hash from app_public.collection c
      where c.name = $1 or c.id = (select i.collection_id from app_public.collection_item i where i.id = $2)`,
    values: [input.pCollection ?? null, input.pId ?? null],
  })
  const found = rows[0]
  if (!found) return null
  const cached = schemas.get(found.name)
  if (cached?.hash === found.hash) return cached.schema
  const { rows: stored } = await client.query<{
    data_schema: z.core.JSONSchema.JSONSchema
  }>({
    text: 'select data_schema from app_public.collection where name = $1',
    values: [found.name],
  })
  const schema = z.fromJSONSchema(stored[0]?.data_schema ?? {})
  schemas.set(found.name, { hash: found.hash, schema })
  return schema
}

/** Validates the item data of collection writes with the JSON Schema the app synced for the collection, before the write runs; imports name the item's index first. */
export const CollectionValidationPlugin = wrapPlans(
  (build) => {
    const collection = build.input?.pgRegistry.pgResources['collection']
    if (!collection) throw new Error('pgResource missing for collection')

    const validated = (
      plan: () => Step,
      _$source: Step,
      fieldArgs: TypedFieldArgs<{ input: WriteInput }>,
    ) => {
      sideEffectWithPgClient(
        collection.executor,
        fieldArgs.getRaw('input'),
        async (client, input) => {
          const data = input.pItems ?? input.pData
          if (data === undefined || data === null) return null
          const schema = await schemaFor(client, input)
          if (schema) parse(input.pItems ? z.array(schema) : schema, data)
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
        importCollectionItems: validated,
      },
    }
  },
  { name: 'CollectionValidationPlugin' },
)

import {
  listOfCodec,
  loadOneWithPgClient,
  type PgClient,
  type PgSelectSingleStep,
  TYPES,
} from 'postgraphile/@dataplan/pg'
import { access, each, object, type Step } from 'postgraphile/grafast'
import { sql } from 'postgraphile/pg-sql2'
import { extendSchema, gql } from 'postgraphile/utils'

import type { TypedFieldArgs } from '#pg/types.js'

import { cappedList } from './capped-list.js'

const READS_MAX = 4

const UUID_LIST = listOfCodec(TYPES.uuid)
const TEXT_LIST = listOfCodec(TYPES.text)

interface ReferrersRead {
  collection: string
  field: string
  within?: boolean | null
  sort?: string | null
  desc?: boolean | null
  first?: number | null
  fields?: readonly string[] | null
}

interface ReferencedByArgs {
  reads: ReferrersRead[]
  published?: boolean | null
}

type Lookup = readonly [
  id: string,
  read: ReferrersRead,
  published: boolean | null | undefined,
]

/** A lookup's read with its defaults, in the argument order of `collection_referrer_ids` up to the targets. */
const readOf = ([, read, published]: Lookup) => [
  read.collection,
  read.field,
  read.within ?? false,
  published ?? false,
  read.sort ?? null,
  read.desc ?? false,
  read.first ?? null,
]

/** The ids referencing each looked up item, in one statement for all items and reads. */
async function referrerIds(client: PgClient, lookups: readonly Lookup[]) {
  const keys = lookups.map((lookup) => JSON.stringify(readOf(lookup)))
  const reads = new Map<string, Set<string>>()
  for (const [index, key] of keys.entries()) {
    const targets = reads.get(key) ?? new Set<string>()
    targets.add(lookups[index]![0])
    reads.set(key, targets)
  }
  const { rows } = await client.query<{
    n: number
    target_id: string
    item_id: string
  }>({
    text: `select g.n::integer as n, r.target_id, r.item_id
      from jsonb_array_elements($1::jsonb) with ordinality g(read, n)
      cross join lateral app_private.collection_referrer_ids(
        g.read ->> 0, g.read ->> 1, (g.read ->> 2)::boolean,
        array(select jsonb_array_elements_text(g.read -> 7))::uuid[],
        (g.read ->> 3)::boolean, g.read ->> 4, (g.read ->> 5)::boolean, (g.read ->> 6)::integer
      ) with ordinality r(target_id, item_id, k)
      order by g.n, r.k`,
    values: [
      JSON.stringify(
        Array.from(reads, ([key, targets]) =>
          (JSON.parse(key) as unknown[]).concat([Array.from(targets)]),
        ),
      ),
    ],
  })
  const order = [...reads.keys()]
  const found = Map.groupBy(
    rows,
    (row) => `${order[row.n - 1]}:${row.target_id}`,
  )
  return lookups.map((lookup, index) =>
    (found.get(`${keys[index]}:${lookup[0]}`) ?? []).map((row) => row.item_id),
  )
}

/** `CollectionItem.referencedBy`: per read, the items of a collection whose reference field points at the item, all items of a page in one statement per read. */
export const CollectionReferencedByPlugin = extendSchema((build) => {
  const items = build.input.pgRegistry.pgResources['collection_item']
  if (!items) throw new Error('pgResource missing for collection_item')

  return {
    typeDefs: gql`
      """
      One read of \`referencedBy\`: the items of \`collection\` whose indexed reference field \`field\` points at the item, or with \`within\` at it or an item below it in its tree, ordered by \`sort\` like \`collectionItemsList\`.
      """
      input CollectionReferrersRead {
        collection: String!
        field: String!
        within: Boolean
        sort: String
        desc: Boolean
        """
        At most 50; defaults to 10.
        """
        first: Int
        """
        The top-level fields each referring item's \`data\` holds; all fields when null.
        """
        fields: [String!]
      }

      """
      An item one read of \`referencedBy\` finds, with its live or draft data as the read projects it.
      """
      type CollectionReferrer {
        item: CollectionItem!
        data: JSON
      }

      """
      The items one read of \`referencedBy\` finds.
      """
      type CollectionReferrersEntry {
        referrers: [CollectionReferrer!]!
      }

      extend type CollectionItem {
        """
        The items referencing this one, per read (at most 4), returned in read order; live items with \`published\`. Not selectable below \`referencedItemsList\`, \`ancestorsList\`, \`collectionItemsBatch\` or another \`referencedBy\`.
        """
        referencedBy(
          reads: [CollectionReferrersRead!]!
          published: Boolean
        ): [CollectionReferrersEntry!]!
      }
    `,
    objects: {
      CollectionItem: {
        plans: {
          referencedBy(
            $item: PgSelectSingleStep,
            fieldArgs: TypedFieldArgs<ReferencedByArgs>,
          ) {
            const $id = $item.get('id')
            const $reads = cappedList(
              fieldArgs.getRaw('reads'),
              READS_MAX,
              'Too many referencedBy reads',
            )
            const $published = fieldArgs.getRaw('published')
            return each($reads, ($read) =>
              object({
                fields: access($read, 'fields'),
                published: $published,
                ids: loadOneWithPgClient(
                  items.executor,
                  [$id, $read, $published],
                  (client, lookups) =>
                    referrerIds(client, lookups as readonly Lookup[]),
                ),
              }),
            )
          },
        },
      },
      CollectionReferrersEntry: {
        plans: {
          referrers($entry: Step) {
            const $select = items.find()
            const $ids = $select.placeholder(access($entry, 'ids'), UUID_LIST)
            const $fields = $select.placeholder(
              access($entry, 'fields'),
              TEXT_LIST,
            )
            const $published = $select.placeholder(
              access($entry, 'published'),
              TYPES.boolean,
            )
            $select.where(sql`${$select.alias}.id = any(${$ids})`)
            $select.orderBy({
              codec: TYPES.int,
              fragment: sql`array_position(${$ids}, ${$select.alias}.id)`,
              direction: 'ASC',
            })
            return each($select, ($item) =>
              object({
                item: $item,
                data: ($item as PgSelectSingleStep).select(
                  sql`case when coalesce(${$published}, false)
                    then app_public.collection_item_live_data(${$select.alias}, ${$fields})
                    else app_public.collection_item_draft_data(${$select.alias}, ${$fields}) end`,
                  TYPES.jsonb,
                ),
              }),
            )
          },
        },
      },
    },
  }
}, 'CollectionReferencedByPlugin')

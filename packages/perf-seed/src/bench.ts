import { pool } from '@rblocks/backend/pg/pool'
import { itemReference } from '@rblocks/core/fields'
import { MoveTreeNodeMutation } from '@rblocks/core/internal/cms/document-tree/operations.js'
import {
  ContentCreateCollectionItemMutation,
  ContentImportCollectionItemsMutation,
  ContentPatchCollectionItemMutation,
  ContentUpsertCollectionItemMutation,
} from '@rblocks/core/internal/content/collections/operations.js'
import { generateKeyBetween } from 'fractional-indexing'
import { v7 as uuidv7 } from 'uuid'

import type { Run } from './api.js'
import type { SeedActor } from './db.js'

import { createApi } from './api.js'
import { times } from './arrays.js'
import { blankDocument } from './content/document.js'
import { ADMIN_SQL, CATEGORY_PARENT_SQL } from './targets.js'
import { CreatePage } from './write/trees.js'

const RUNS = 5
const BATCH = 1000
const CHILDREN = 200

type Data = Record<string, unknown>

type Items = { id: string; data: Data }[]

interface Targets {
  admin: SeedActor
  posts: Items
  redirects: Items
  categoryParent: string
  pages: { parentId: string; firstKey: string; lastId: string }
}

interface Bench {
  name: string
  run: (as: Run, index: number) => Promise<unknown>
}

const firstItems = (collection: string) => `(
  select json_agg(json_build_object('id', i.id, 'data', i.data) order by i.id)
  from (select i.id, i.data from app_public.collection_item i
        join app_public.collection c on c.id = i.collection_id
        where c.name = '${collection}' and i.deleted_at is null
        order by i.id limit ${BATCH}) as i)`

const TARGETS_SQL = `
select
  ${ADMIN_SQL} as admin,
  ${firstItems('posts')} as posts,
  ${firstItems('redirects')} as redirects,
  ${CATEGORY_PARENT_SQL} as "categoryParent",
  (select json_build_object('parentId', t.parent_id, 'firstKey', min(t.order_index),
       'lastId', (array_agg(t.id order by t.order_index desc))[1])
     from app_public.document_tree t where t.parent_id is not null
     group by t.parent_id order by count(*) desc limit 1) as pages
`

const retitled = (data: Data) => ({
  ...data,
  title: `${String(data['title'])} ·`,
})

const importing = (
  name: string,
  collection: string,
  items: (run: number) => unknown[],
  upsert?: string,
): Bench => ({
  name,
  run: (as, run) =>
    as(ContentImportCollectionItemsMutation, {
      collection,
      items: items(run),
      upsert,
    }),
})

function benches({
  posts,
  redirects,
  categoryParent,
  pages,
}: Targets): Bench[] {
  const post = (index: number) => posts[index % posts.length]!
  const parent = itemReference('categories', categoryParent)
  return [
    importing(`posts: import ${BATCH} new`, 'posts', (run) =>
      posts.map(({ data }, index) => ({
        ...retitled(data),
        slug: `bench-${run}-${index}`,
      })),
    ),
    importing(`redirects: import ${BATCH} new`, 'redirects', (run) =>
      redirects.map(({ data }, index) => ({
        ...data,
        source: `/bench-${run}-${index}`,
      })),
    ),
    importing(`categories: import ${CHILDREN} children`, 'categories', (run) =>
      times(CHILDREN, (index) => ({
        name: `Bench ${run}-${index}`,
        slug: `bench-${run}-${index}`,
        parent,
      })),
    ),
    importing(
      `posts: upsert ${BATCH} changed`,
      'posts',
      () => posts.map(({ data }) => ({ data: retitled(data) })),
      'slug',
    ),
    importing(
      `posts: upsert ${BATCH} unchanged`,
      'posts',
      () => posts.map(({ data }) => ({ data })),
      'slug',
    ),
    {
      name: 'posts: patch one',
      run: (as, run) =>
        as(ContentPatchCollectionItemMutation, {
          collection: 'posts',
          id: post(run).id,
          data: { title: retitled(post(run).data).title },
          fields: ['title'],
        }),
    },
    {
      name: 'posts: upsert one',
      run: (as, run) =>
        as(ContentUpsertCollectionItemMutation, {
          collection: 'posts',
          key: 'slug',
          data: retitled(post(run).data),
          fields: ['title'],
        }),
    },
    {
      name: 'categories: create in the largest sibling set',
      run: (as, run) =>
        as(ContentCreateCollectionItemMutation, {
          collection: 'categories',
          data: { name: `Bench ${run}`, slug: `bench-${run}`, parent },
        }),
    },
    {
      name: 'pages: create in the largest sibling set',
      run: (as, run) =>
        as(CreatePage, {
          input: {
            pParentId: pages.parentId,
            pName: `Bench ${run}`,
            pSlug: `bench-${run}`,
            pDocumentId: uuidv7(),
            pData: blankDocument('page'),
            pType: 'page',
          },
        }),
    },
    {
      name: 'pages: move the last sibling first',
      run: (as) =>
        as(MoveTreeNodeMutation, {
          nodeId: pages.lastId,
          newParentId: pages.parentId,
          newOrderIndex: generateKeyBetween(null, pages.firstKey),
        }),
    },
  ]
}

const median = (values: readonly number[]) =>
  values.toSorted((left, right) => left - right)[Math.floor(values.length / 2)]!

const [{ rows }, api] = await Promise.all([
  pool.query<Targets>(TARGETS_SQL),
  createApi(),
])
const targets = rows[0]!
const client = await pool.connect()
try {
  await client.query('begin')
  const as = api.inTransaction(client)(targets.admin)
  const results = []
  for (const bench of benches(targets)) {
    const elapsed = []
    for (let run = 0; run < RUNS; run++) {
      await client.query('savepoint bench')
      const start = performance.now()
      await bench.run(as, run)
      elapsed.push(performance.now() - start)
      await client.query('rollback to savepoint bench')
    }
    results.push({
      bench: bench.name,
      'min ms': Math.round(Math.min(...elapsed)),
      'median ms': Math.round(median(elapsed)),
    })
  }
  console.table(results)
} finally {
  await client.query('rollback')
  client.release()
  await api.release()
}

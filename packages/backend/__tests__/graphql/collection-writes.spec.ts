import { defineCollection, field } from '@rblocks/core/schema'
import { expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  itemCreator,
  withSyncedCollections,
} from '../helpers/collection-api.js'
import { topic, topics } from '../helpers/collection-trees.js'
import { createItem } from '../helpers/collections.js'
import { openOwnerClient, openTestClient } from '../helpers/pg-session.js'
import { becomePublisher } from '../helpers/publish.js'
import {
  errorCode,
  extensionsOf,
  fieldErrorsOf,
  runAuthenticatedGraphQLQuery,
  serviceBearerHeaders,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()

const PatchMutation = graphql(`
  mutation PatchCollectionItem(
    $collection: String!
    $id: UUID!
    $data: JSON!
    $fields: [String!]
    $revision: Int
  ) {
    patchCollectionItem(
      input: {
        collection: $collection
        id: $id
        data: $data
        fields: $fields
        revision: $revision
      }
    ) {
      id
      revision
      created
      result {
        rowId
        revision
        draftData
      }
    }
  }
`)

const UpsertMutation = graphql(`
  mutation UpsertCollectionItem(
    $collection: String!
    $key: String!
    $data: JSON!
  ) {
    upsertCollectionItem(
      input: { collection: $collection, key: $key, data: $data }
    ) {
      id
      revision
      created
      result {
        rowId
        draftData
      }
    }
  }
`)

const ImportMutation = graphql(`
  mutation UpsertCollectionItems(
    $collection: String!
    $items: JSON!
    $upsert: String
  ) {
    importCollectionItems(
      input: { collection: $collection, items: $items, upsert: $upsert }
    ) {
      ids
      created
      updated
      unchanged
    }
  }
`)

const links = defineCollection({
  name: 'graphql-links',
  titleField: 'title',
  fields: field.object({
    slug: field.string({ index: 'unique' }),
    title: field.string(),
    note: field.string().optional(),
  }),
})

async function signedIn(name: string) {
  const { headers } = await signedInUser(name)
  return { headers, create: itemCreator(headers) }
}

const patcher =
  (headers: Headers, id: string) =>
  (data: object, fields?: string[], revision?: number) =>
    runAuthenticatedGraphQLQuery(PatchMutation, headers, {
      collection: 'graphql-links',
      id,
      data,
      fields,
      revision,
    })

test('patches the named fields of a draft and removes named fields the data lacks', async () => {
  await withSyncedCollections([links], async () => {
    const { headers, create } = await signedIn('collection-patch')
    const id = await create('graphql-links', {
      slug: 'a',
      title: 'A',
      note: 'n',
    })
    const patch = patcher(headers, id)

    const renamed = await patch({ title: 'B' })
    expect(renamed.data?.patchCollectionItem).toEqual({
      id,
      revision: 2,
      created: false,
      result: {
        rowId: id,
        revision: 2,
        draftData: { slug: 'a', title: 'B', note: 'n' },
      },
    })
    const cleared = await patch({}, ['note'])
    expect(cleared.data?.patchCollectionItem?.result?.draftData).toEqual({
      slug: 'a',
      title: 'B',
    })
  })
})

test('refuses a patch that leaves the item invalid, sets an unknown field or is stale', async () => {
  await withSyncedCollections([links], async () => {
    const { headers, create } = await signedIn('collection-patch-refused')
    const id = await create('graphql-links', { slug: 'b', title: 'B' })
    const patch = patcher(headers, id)

    expect(fieldErrorsOf((await patch({}, ['title'])).errors)).toEqual([
      { path: 'title', message: expect.any(String) },
    ])
    expect(fieldErrorsOf((await patch({ color: 'red' })).errors)).toEqual([
      { path: 'color', message: 'Unknown field' },
    ])
    expect(errorCode((await patch({ title: 'C' }, undefined, 2)).errors)).toBe(
      'COLLECTION_ITEM_CONFLICT',
    )
  })
})

test('repairs a draft whose field the re-synced schema dropped', async () => {
  const before = defineCollection({
    ...links,
    name: 'graphql-links-before',
    fields: field.object({ ...links.fields.shape, color: field.string() }),
  })
  await withSyncedCollections([before], async () => {
    const { headers, create } = await signedIn('collection-patch-repair')
    const id = await create('graphql-links-before', {
      slug: 'c',
      title: 'C',
      color: 'red',
    })
    await withSyncedCollections(
      [defineCollection({ ...links, name: 'graphql-links-before' })],
      async () => {
        const patched = await runAuthenticatedGraphQLQuery(
          PatchMutation,
          headers,
          {
            collection: 'graphql-links-before',
            id,
            data: { title: 'D' },
          },
        )
        expect(patched.errors).toBeUndefined()
        expect(patched.data?.patchCollectionItem?.result?.draftData).toEqual({
          slug: 'c',
          title: 'D',
        })
      },
    )
  })
})

test('upserts by a unique key, patching the holder with the fields it was given', async () => {
  await withSyncedCollections([links], async () => {
    const { headers } = await signedIn('collection-upsert')
    const upsert = (data: object, key = 'slug') =>
      runAuthenticatedGraphQLQuery(UpsertMutation, headers, {
        collection: 'graphql-links',
        key,
        data,
      })

    const created = await upsert({ slug: 'u', title: 'U', note: 'keep' })
    expect(created.data?.upsertCollectionItem?.created).toBe(true)
    const patched = await upsert({ slug: 'u', title: 'V' })
    expect(patched.data?.upsertCollectionItem).toEqual({
      id: created.data?.upsertCollectionItem?.id,
      revision: 2,
      created: false,
      result: {
        rowId: created.data?.upsertCollectionItem?.id,
        draftData: { slug: 'u', title: 'V', note: 'keep' },
      },
    })
    const refused = await upsert({ slug: 'w', title: 'W' }, 'title')
    expect(extensionsOf(refused.errors)).toEqual({
      code: 'CONTENT_REQUEST_INVALID',
      reason: 'Field title is not indexed',
    })
  })
})

test('tells a token that may only write which revision its patch or upsert left', async () => {
  await withSyncedCollections([links], async () => {
    const writer = await serviceBearerHeaders(['content:write'])
    const upsert = (data: object) =>
      runAuthenticatedGraphQLQuery(UpsertMutation, writer, {
        collection: 'graphql-links',
        key: 'slug',
        data,
      })
    const upserted = await upsert({ slug: 'receipt', title: 'R' })
    expect(upserted.errors).toBeUndefined()
    const id = upserted.data?.upsertCollectionItem?.id ?? ''
    expect(upserted.data?.upsertCollectionItem).toEqual({
      id,
      revision: 1,
      created: true,
      result: null,
    })

    const patched = await runAuthenticatedGraphQLQuery(PatchMutation, writer, {
      collection: 'graphql-links',
      id,
      data: { title: 'S' },
    })
    expect(patched.errors).toBeUndefined()
    expect(patched.data?.patchCollectionItem).toEqual({
      id,
      revision: 2,
      created: false,
      result: null,
    })

    const unchanged = await upsert({ slug: 'receipt', title: 'S' })
    expect(unchanged.data?.upsertCollectionItem).toMatchObject({
      id,
      revision: 2,
      created: false,
    })
  })
})

test('retries an upsert once when a concurrent create takes its key', async () => {
  await withSyncedCollections([links], async () => {
    const { headers } = await signedIn('collection-upsert-race')
    await using rival = await openTestClient()
    await rival.client.query('begin')
    await becomePublisher(rival.client)
    const taken = await createItem(rival.client, 'graphql-links', {
      slug: 'raced',
      title: 'R',
    })
    const upserted = runAuthenticatedGraphQLQuery(UpsertMutation, headers, {
      collection: 'graphql-links',
      key: 'slug',
      data: { slug: 'raced', title: 'U' },
    })
    await new Promise((resolve) => setTimeout(resolve, 300))
    await rival.client.query('commit')

    expect((await upserted).data?.upsertCollectionItem).toEqual({
      id: taken.id,
      revision: 2,
      created: false,
      result: { rowId: taken.id, draftData: { slug: 'raced', title: 'U' } },
    })
  })
})

test('imports with upsert all or nothing and counts what changed', async () => {
  await withSyncedCollections([links], async () => {
    const { headers, create } = await signedIn('collection-import-upsert')
    const existing = await create('graphql-links', { slug: 'x', title: 'X' })
    const upsertAll = (...items: object[]) =>
      runAuthenticatedGraphQLQuery(ImportMutation, headers, {
        collection: 'graphql-links',
        upsert: 'slug',
        items: items.map((data) => ({ data })),
      })

    const repeated = await upsertAll(
      { slug: 'x', title: 'X2' },
      { slug: 'y', title: 'Y' },
      { slug: 'x', title: 'X3' },
    )
    expect(fieldErrorsOf(repeated.errors)).toEqual([
      { path: '2.slug', message: 'Repeats the key of item 0' },
    ])

    const items = [
      { slug: 'x', title: 'X2' },
      { slug: 'y', title: 'Y' },
    ]
    const imported = await upsertAll(...items)
    expect(imported.data?.importCollectionItems).toEqual({
      ids: [existing, expect.any(String)],
      created: 1,
      updated: 1,
      unchanged: 0,
    })
    expect(
      (await upsertAll(...items)).data?.importCollectionItems,
    ).toMatchObject({
      ids: imported.data?.importCollectionItems?.ids,
      unchanged: 2,
    })

    await using owner = await openOwnerClient()
    await owner.client.query(
      'select app_private.set_collection_items_live($1, true)',
      [[existing]],
    )
    await runAuthenticatedGraphQLQuery(PatchMutation, headers, {
      collection: 'graphql-links',
      id: existing,
      data: { slug: 'x-renamed' },
    })
    const sameItem = await upsertAll(
      { slug: 'x', title: 'X2' },
      { slug: 'x-renamed', title: 'X3' },
    )
    expect(fieldErrorsOf(sameItem.errors)).toEqual([
      { path: '1.slug', message: 'Matches the same stored item as item 0' },
    ])
  })
})

test('refuses a unique value two items of one import hold', async () => {
  await withSyncedCollections([links], async () => {
    const { headers } = await signedIn('collection-import-repeat')
    const imported = await runAuthenticatedGraphQLQuery(
      ImportMutation,
      headers,
      {
        collection: 'graphql-links',
        items: [
          { slug: 'a', title: 'A' },
          { slug: 'b', title: 'B' },
          { slug: 'a', title: 'A2' },
        ],
      },
    )
    expect(fieldErrorsOf(imported.errors)).toEqual([
      { path: '2.slug', message: 'Repeats the value of item 0' },
    ])
  })
})

test('refuses a slug path two new siblings of one import share', async () => {
  await withSyncedCollections([topics], async () => {
    const { headers, create } = await signedIn('collection-import-siblings')
    const parent = await create('path-topics', topic('Crete'))
    const imported = await runAuthenticatedGraphQLQuery(
      ImportMutation,
      headers,
      {
        collection: 'path-topics',
        items: [topic('Gorges', parent), topic('Gorges', parent)],
      },
    )
    expect(fieldErrorsOf(imported.errors)).toEqual([
      { path: '1.slug', message: 'Repeats the slug path of item 0' },
    ])
  })
})

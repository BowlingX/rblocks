import { buildContentIndexSpec } from '@rblocks/core/cms/index-spec'
import { itemReference, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'
import { HOST_APP_CLIENT_SCOPES } from '#lib/oauth-scopes.js'

import {
  errorCode,
  runAuthenticatedGraphQLQuery,
  runGraphQLQuery,
  serviceBearerHeaders,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()

const SyncMutation = graphql(`
  mutation SyncCollections($spec: JSON!) {
    syncContentIndexSpec(input: { spec: $spec }) {
      changed
    }
  }
`)

const CreateItemMutation = graphql(`
  mutation CreateCollectionItem($collection: String!, $data: JSON!) {
    createCollectionItem(input: { pCollection: $collection, pData: $data }) {
      result {
        rowId
        revision
      }
    }
  }
`)

const ItemsQuery = graphql(`
  query CollectionItems($collection: String!, $filter: JSON) {
    collectionItemsList(pCollection: $collection, pFilter: $filter) {
      rowId
      draftData
    }
  }
`)

const notes = defineCollection({
  name: 'graphql-notes',
  titleField: 'title',
  fields: field.object({
    title: field.string(),
    topic: field.string({ index: true }),
  }),
})

test('creates and lists collection items through the API', async () => {
  const machine = await serviceBearerHeaders(HOST_APP_CLIENT_SCOPES)
  await runAuthenticatedGraphQLQuery(SyncMutation, machine, {
    spec: buildContentIndexSpec({ collections: [notes] }),
  })
  try {
    const { headers } = await signedInUser('collections')
    for (const [title, topic] of [
      ['First', 'news'],
      ['Second', 'docs'],
    ]) {
      const created = await runAuthenticatedGraphQLQuery(
        CreateItemMutation,
        headers,
        { collection: 'graphql-notes', data: { title, topic } },
      )
      expect(created.errors).toBeUndefined()
    }

    const listed = await runAuthenticatedGraphQLQuery(ItemsQuery, headers, {
      collection: 'graphql-notes',
      filter: { topic: 'docs' },
    })
    expect(listed.errors).toBeUndefined()
    expect(
      listed.data?.collectionItemsList?.map((item) => item?.draftData),
    ).toEqual([{ title: 'Second', topic: 'docs' }])
  } finally {
    await runAuthenticatedGraphQLQuery(SyncMutation, machine, {
      spec: buildContentIndexSpec({}),
    })
  }
})

const fieldErrorsOf = (errors: readonly unknown[] | undefined) =>
  (errors as { extensions?: { fieldErrors?: unknown[] } }[] | undefined)?.[0]
    ?.extensions?.fieldErrors

const ImportItemsMutation = graphql(`
  mutation ImportCollectionItems($collection: String!, $items: JSON!) {
    importCollectionItems(input: { pCollection: $collection, pItems: $items }) {
      result
    }
  }
`)

test('rejects item data that does not fit the synced schema', async () => {
  const machine = await serviceBearerHeaders(HOST_APP_CLIENT_SCOPES)
  await runAuthenticatedGraphQLQuery(SyncMutation, machine, {
    spec: buildContentIndexSpec({ collections: [notes] }),
  })
  try {
    const { headers } = await signedInUser('collections-invalid')
    const created = await runAuthenticatedGraphQLQuery(
      CreateItemMutation,
      headers,
      { collection: 'graphql-notes', data: { title: 3, topic: 'news' } },
    )
    expect(errorCode(created.errors)).toBe('INVALID_INPUT')
    expect(fieldErrorsOf(created.errors)).toEqual([
      {
        path: 'title',
        message: 'Invalid input: expected string, received number',
      },
    ])

    const imported = await runAuthenticatedGraphQLQuery(
      ImportItemsMutation,
      headers,
      {
        collection: 'graphql-notes',
        items: [{ title: 'Fine', topic: 'news' }, { title: 'No topic' }],
      },
    )
    expect(fieldErrorsOf(imported.errors)).toEqual([
      {
        path: '1.topic',
        message: 'Invalid input: expected string, received undefined',
      },
    ])

    const listed = await runAuthenticatedGraphQLQuery(ItemsQuery, headers, {
      collection: 'graphql-notes',
    })
    expect(
      listed.data?.collectionItemsList?.map((item) => item?.draftData),
    ).not.toContainEqual({ title: 'Fine', topic: 'news' })
  } finally {
    await runAuthenticatedGraphQLQuery(SyncMutation, machine, {
      spec: buildContentIndexSpec({}),
    })
  }
})

const ReferencedItemsQuery = graphql(`
  query ReferencedCollectionItems($collection: String!) {
    collectionItemsList(pCollection: $collection, pPublished: true) {
      referencedItemsList(pFields: ["tag", "secret"], pPublished: true) {
        liveData
      }
    }
  }
`)

test('reads the items of reference fields, leaving out those the token may not read', async () => {
  const tags = defineCollection({
    name: 'graphql-tags',
    titleField: 'name',
    publicRead: true,
    fields: field.object({ name: field.string() }),
  })
  const secrets = defineCollection({
    name: 'graphql-secrets',
    titleField: 'name',
    fields: field.object({ name: field.string() }),
  })
  const posts = defineCollection({
    name: 'graphql-posts',
    titleField: 'title',
    publicRead: true,
    fields: field.object({
      title: field.string(),
      tag: reference(tags),
      secret: reference(secrets),
    }),
  })
  const machine = await serviceBearerHeaders(HOST_APP_CLIENT_SCOPES)
  await runAuthenticatedGraphQLQuery(SyncMutation, machine, {
    spec: buildContentIndexSpec({ collections: [tags, secrets, posts] }),
  })
  try {
    const { headers } = await signedInUser('collections-references')
    const create = async (collection: string, data: object) => {
      const created = await runAuthenticatedGraphQLQuery(
        CreateItemMutation,
        headers,
        { collection, data },
      )
      return created.data?.createCollectionItem?.result?.rowId ?? ''
    }
    const tag = await create('graphql-tags', { name: 'News' })
    const secret = await create('graphql-secrets', { name: 'Hidden' })
    await create('graphql-posts', {
      title: 'Hello',
      tag: itemReference('graphql-tags', tag),
      secret: itemReference('graphql-secrets', secret),
    })

    const read = await runAuthenticatedGraphQLQuery(
      ReferencedItemsQuery,
      await serviceBearerHeaders(),
      { collection: 'graphql-posts' },
    )
    expect(read.errors).toBeUndefined()
    expect(read.data?.collectionItemsList).toEqual([
      { referencedItemsList: [{ liveData: { name: 'News' } }] },
    ])
  } finally {
    await runAuthenticatedGraphQLQuery(SyncMutation, machine, {
      spec: buildContentIndexSpec({}),
    })
  }
})

test('rejects referencedItemsList below another one, also through fragments and other fields', async () => {
  const { headers } = await signedInUser('collections-nesting')
  const nested = await runGraphQLQuery({
    query: `
      query Nested {
        collectionItemsList(pCollection: "graphql-posts") {
          referencedItemsList(pFields: ["tag"]) { ...Deeper }
        }
      }
      fragment Deeper on CollectionItem {
        references {
          nodes { ... on ItemReference { item { referencedItemsList(pFields: ["tag"]) { rowId } } } }
        }
      }
    `,
    headers,
  })
  expect(nested.errors).toEqual([
    expect.objectContaining({
      message:
        'referencedItemsList cannot be selected below another referencedItemsList; pass dot paths such as "category.parent" in pFields instead.',
    }),
  ])
})

test('rejects ancestorsList below another one and allows it below referencedItemsList', async () => {
  const { headers } = await signedInUser('collections-ancestors')
  const read = (selection: string) =>
    runGraphQLQuery({
      query: `query Read { collectionItemsList(pCollection: "graphql-posts") { ${selection} } }`,
      headers,
    })
  expect(
    (await read('ancestorsList { ancestorsList { rowId } }')).errors,
  ).toEqual([
    expect.objectContaining({
      message:
        'ancestorsList cannot be selected below another ancestorsList; it already lists every item above.',
    }),
  ])
  const below = await read(
    'referencedItemsList(pFields: ["tag"]) { ancestorsList { rowId } }',
  )
  expect(JSON.stringify(below.errors ?? [])).not.toContain(
    'cannot be selected below',
  )
})

const BatchQuery = graphql(`
  query CollectionItemsBatch($queries: [CollectionItemsRead!]!) {
    collectionItemsBatch(queries: $queries, published: true) {
      items {
        liveData
        referencedItemsList(pFields: ["tag"], pPublished: true) {
          liveData
        }
      }
    }
  }
`)

test('reads several queries of different collections in one request, each in query order', async () => {
  const tags = defineCollection({
    name: 'graphql-batch-tags',
    titleField: 'name',
    publicRead: true,
    fields: field.object({ name: field.string({ index: true }) }),
  })
  const posts = defineCollection({
    name: 'graphql-batch-posts',
    titleField: 'title',
    publicRead: true,
    fields: field.object({ title: field.string(), tag: reference(tags) }),
  })
  const machine = await serviceBearerHeaders(HOST_APP_CLIENT_SCOPES)
  await runAuthenticatedGraphQLQuery(SyncMutation, machine, {
    spec: buildContentIndexSpec({ collections: [tags, posts] }),
  })
  try {
    const { headers } = await signedInUser('collections-batch')
    const create = async (collection: string, data: object) => {
      const created = await runAuthenticatedGraphQLQuery(
        CreateItemMutation,
        headers,
        { collection, data },
      )
      return created.data?.createCollectionItem?.result?.rowId ?? ''
    }
    const news = await create('graphql-batch-tags', { name: 'News' })
    await create('graphql-batch-tags', { name: 'Travel' })
    await create('graphql-batch-posts', {
      title: 'Hello',
      tag: itemReference('graphql-batch-tags', news),
    })

    const read = await runAuthenticatedGraphQLQuery(
      BatchQuery,
      await serviceBearerHeaders(),
      {
        queries: [
          { collection: 'graphql-batch-tags', sort: 'name', desc: true },
          { collection: 'graphql-batch-posts' },
          { collection: 'graphql-batch-tags', sort: 'name', first: 1 },
        ],
      },
    )
    expect(read.errors).toBeUndefined()
    expect(
      read.data?.collectionItemsBatch.map(({ items }) =>
        items.map((item) => [
          item?.liveData,
          item?.referencedItemsList?.map((referenced) => referenced?.liveData),
        ]),
      ),
    ).toEqual([
      [
        [{ name: 'Travel' }, []],
        [{ name: 'News' }, []],
      ],
      [
        [
          { title: 'Hello', tag: itemReference('graphql-batch-tags', news) },
          [{ name: 'News' }],
        ],
      ],
      [[{ name: 'News' }, []]],
    ])

    const tooMany = await runAuthenticatedGraphQLQuery(
      BatchQuery,
      await serviceBearerHeaders(),
      {
        queries: Array.from({ length: 101 }, () => ({
          collection: 'graphql-batch-tags',
        })),
      },
    )
    expect(errorCode(tooMany.errors)).toBe('COLLECTION_REQUEST_INVALID')
  } finally {
    await runAuthenticatedGraphQLQuery(SyncMutation, machine, {
      spec: buildContentIndexSpec({}),
    })
  }
})

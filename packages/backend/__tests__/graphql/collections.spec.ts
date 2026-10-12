import { buildContentIndexSpec } from '@rblocks/core/cms/index-spec'
import { defineCollection, field } from '@rblocks/core/schema'
import { expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'
import { HOST_APP_CLIENT_SCOPES } from '#lib/oauth-scopes.js'

import {
  errorCode,
  runAuthenticatedGraphQLQuery,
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

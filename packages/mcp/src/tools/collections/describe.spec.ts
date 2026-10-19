import { defineCollection, field } from '@rblocks/core/schema'
import { beforeEach, expect, it } from 'vitest'
import * as z from 'zod'

import { projectCollectionRegistry } from '#registry/collections.js'
import {
  answer,
  callTool,
  recordingClient,
} from '#tools/__fixtures__/tool-harness.js'

import {
  registerDescribeCollectionsTool,
  registerListCollectionsTool,
} from './describe.js'
import { CollectionsQuery } from './operations.js'

const collections = projectCollectionRegistry({
  posts: defineCollection({
    name: 'posts',
    label: 'Posts',
    titleField: 'title',
    publishable: true,
    fields: z.object({ title: field.string() }),
  }),
  links: defineCollection({
    name: 'links',
    titleField: 'title',
    sortable: true,
    fields: z.object({ title: field.string() }),
  }),
  drafts: defineCollection({
    name: 'drafts',
    titleField: 'title',
    fields: z.object({ title: field.string() }),
  }),
})

const row = (name: string, overrides: object = {}) => ({
  name,
  titleField: 'title',
  publishable: false,
  sortable: false,
  parentField: null,
  slugField: null,
  retiredAt: null,
  itemCount: 3,
  ...overrides,
})

let client = recordingClient()

beforeEach(() => {
  client = recordingClient()
})

it('lists every collection with its count once the backend holds its definition', async () => {
  client.respondWith(
    answer(CollectionsQuery, {
      collections: {
        nodes: [
          row('posts', { publishable: true, itemCount: 10_001 }),
          row('links', { sortable: false }),
        ],
      },
    }),
  )
  const result = await callTool(
    (server) => registerListCollectionsTool(server, client.gql, collections),
    {},
  )
  expect(result.structuredContent).toEqual({
    collections: [
      {
        name: 'posts',
        label: 'Posts',
        titleField: 'title',
        publishable: true,
        sortable: false,
        tree: false,
        itemCount: 10_001,
        synced: true,
      },
      expect.objectContaining({
        name: 'links',
        itemCount: null,
        synced: false,
      }),
      expect.objectContaining({
        name: 'drafts',
        itemCount: null,
        synced: false,
      }),
    ],
  })
})

it('describes the named collections once each', async () => {
  const result = await callTool(
    (server) => registerDescribeCollectionsTool(server, collections),
    { names: ['links', 'posts', 'links'] },
  )
  expect(result.structuredContent).toEqual({
    collections: [
      expect.objectContaining({ name: 'links', sortable: true }),
      expect.objectContaining({ name: 'posts', publishable: true }),
    ],
  })
})

it('refuses a collection the project does not define', async () => {
  await expect(
    callTool((server) => registerDescribeCollectionsTool(server, collections), {
      names: ['pages'],
    }),
  ).rejects.toBeInstanceOf(z.ZodError)
})

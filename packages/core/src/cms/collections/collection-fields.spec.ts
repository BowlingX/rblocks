import { expect, it } from 'vitest'
import * as z from 'zod'

import { asset } from '#fields/asset/asset.js'
import { reference } from '#fields/reference/reference.js'
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

import { collectionFields } from './collection-fields.js'

const people = defineCollection({
  name: 'people',
  titleField: 'name',
  fields: z.object({ name: field.string() }),
})

const events = defineCollection({
  name: 'events',
  titleField: 'title',
  fields: z.object({
    title: field.string({ index: true }),
    online: field.boolean({ index: true }),
    tags: field.array(field.string()),
    cover: asset(),
    host: reference(people, { index: true }),
    guests: reference('people', { multiple: true }),
  }),
})

it('lists the single values, assets and references a list shows, with the collections they reference', () => {
  expect(collectionFields(events)).toEqual([
    {
      key: 'title',
      label: 'title',
      kind: 'text',
      multiple: false,
      indexed: true,
      sortable: true,
    },
    {
      key: 'online',
      label: 'online',
      kind: 'boolean',
      multiple: false,
      indexed: true,
      sortable: false,
    },
    {
      key: 'cover',
      label: 'cover',
      kind: 'asset',
      multiple: false,
      indexed: false,
      sortable: false,
    },
    {
      key: 'host',
      label: 'host',
      kind: 'item',
      multiple: false,
      indexed: true,
      sortable: false,
      collection: 'people',
    },
    {
      key: 'guests',
      label: 'guests',
      kind: 'item',
      multiple: true,
      indexed: false,
      sortable: false,
      collection: 'people',
    },
  ])
})

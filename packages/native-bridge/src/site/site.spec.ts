import { createElement } from 'react'

import { reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import type { SchemaRef } from '#protocol'

import { demoDocumentTypes } from '#__fixtures__/demo-document.js'

import {
  csvText,
  describeSite,
  describeValueForm,
  parseValue,
  readCsvPart,
  valueDefaults,
  valueSchemaOf,
} from './index.js'

const authors = defineCollection({
  name: 'authors',
  label: 'Authors',
  titleField: 'name',
  fields: z.object({
    name: field.string(),
    email: field.string({ index: 'unique' }),
  }),
})

const posts = defineCollection({
  name: 'posts',
  label: 'Posts',
  description: 'Articles on the blog',
  icon: createElement('svg', { viewBox: '0 0 16 16' }),
  titleField: 'title',
  publishable: true,
  previewUrl: ({ data }) => `/blog/${data.slug}`,
  defaultValues: () => ({ title: 'Untitled' }),
  fields: z
    .object({
      title: field.string({ label: 'Title' }).min(1),
      tone: field
        .enum({
          options: [{ value: 'calm', label: createElement('b', null, 'Calm') }],
        })
        .optional(),
      size: field.enum({ options: ['small', 'large'], index: true }).optional(),
      rank: field
        .enum({
          options: [
            { value: '10', label: 'Ten' },
            { value: '2', label: 'Two' },
          ],
        })
        .optional(),
      shape: z.literal('round').optional(),
      mark: field
        .enum({ options: [{ value: 'star', label: createElement('svg') }] })
        .optional(),
      day: field.date({ index: true }).optional(),
      moment: field.datetime().optional(),
      slug: field.string({ index: 'unique' }).transform((slug) => slug.trim()),
      featured: field.boolean().default(false),
      author: reference(authors, { index: true }),
      starts: field.string().optional(),
      ends: field.string().optional(),
    })
    .refine(({ starts, ends }) => !starts || !ends || starts <= ends, {
      path: ['ends'],
      message: 'Ends before it starts',
    }),
})

const collections = { authors, posts }

const ITEM: SchemaRef = { kind: 'collection', collection: 'posts' }
const ARTICLE: SchemaRef = { kind: 'documentType', type: 'article' }

function schemaOf(ref: SchemaRef) {
  return valueSchemaOf({ collections, documentTypes: demoDocumentTypes }, ref)
}

describe('describeSite', () => {
  it('describes each collection with its columns and the keys the backend sorts and matches by', async () => {
    const site = await describeSite({
      collections,
      assetMetadata: true,
      preview: true,
      revision: 'v1:abc',
      locale: 'de',
    })
    expect(site).toMatchObject({
      revision: 'v1:abc',
      locale: 'de',
      assetMetadata: true,
      preview: true,
    })
    expect(site.collections[0]).toEqual({
      name: 'authors',
      label: 'Authors',
      icon: null,
      titleField: 'name',
      publishable: false,
      publicRead: false,
      sortable: false,
      previewable: false,
      fields: [
        expect.objectContaining({ key: 'name', unique: false }),
        expect.objectContaining({ key: 'email', unique: true }),
      ],
      sortKeys: ['email', '$id', '$createdAt', '$updatedAt'],
      filterKeys: ['$id', '$createdAt', '$updatedAt'],
      upsertKeys: ['email'],
      deletesSubtree: false,
      removedOnDelete: [],
    })
    expect(site.collections[1]).toMatchObject({
      description: 'Articles on the blog',
      icon: { svg: expect.stringContaining('xmlns=') },
      publishable: true,
      previewable: true,
      fields: expect.arrayContaining([
        expect.objectContaining({ key: 'title', label: 'Title' }),
        expect.objectContaining({
          key: 'author',
          kind: 'item',
          collection: 'authors',
          indexed: true,
        }),
      ]),
    })
  })

  it('names the values of a text field with options and what a time field holds', async () => {
    const site = await describeSite({
      collections,
      assetMetadata: false,
      preview: false,
      revision: null,
      locale: 'en',
    })
    const fields = Object.fromEntries(
      site.collections[1]!.fields.map(({ key, options, time }) => [
        key,
        { options, time },
      ]),
    )
    expect(fields).toMatchObject({
      title: { options: undefined, time: undefined },
      tone: { options: [{ value: 'calm', label: 'Calm' }] },
      size: {
        options: [
          { value: 'small', label: 'small' },
          { value: 'large', label: 'large' },
        ],
      },
      rank: {
        options: [
          { value: '2', label: 'Two' },
          { value: '10', label: 'Ten' },
        ],
      },
      shape: { options: [{ value: 'round', label: 'round' }] },
      mark: { options: [{ value: 'star', label: 'star' }] },
      day: { time: 'date' },
      moment: { time: 'datetime' },
      featured: { options: undefined, time: undefined },
    })
  })

  it("renders option labels in the page's language", async () => {
    const site = await describeSite({
      collections,
      assetMetadata: false,
      preview: false,
      revision: null,
      locale: 'de',
      label: async () => 'Ruhig',
    })
    expect(
      site.collections[1]!.fields.find((field) => field.key === 'tone'),
    ).toMatchObject({ options: [{ value: 'calm', label: 'Ruhig' }] })
  })

  it('names an option by its value where its label fails to render', async () => {
    const site = await describeSite({
      collections,
      assetMetadata: false,
      preview: false,
      revision: null,
      locale: 'en',
      label: async () => {
        throw new Error('a label outside its provider')
      },
    })
    expect(
      site.collections[1]!.fields.find((field) => field.key === 'tone'),
    ).toMatchObject({ options: [{ value: 'calm', label: 'calm' }] })
  })

  it('lists the system keys a collection filters by', async () => {
    const site = await describeSite({
      collections,
      assetMetadata: false,
      preview: false,
      revision: null,
      locale: 'en',
    })
    expect(site.collections[1]!.filterKeys).toEqual(
      expect.arrayContaining(['$updatedAt', '$publishedAt']),
    )
  })

  it('describes the document types with their icon and the names of their properties', async () => {
    const site = await describeSite({
      documentTypes: demoDocumentTypes,
      assetMetadata: false,
      preview: false,
      revision: null,
      locale: 'en',
    })
    expect(site.documentTypes).toEqual([
      {
        type: 'article',
        label: 'Article',
        icon: { svg: expect.stringContaining('lucide-megaphone') },
        fields: ['title', 'teaser', 'sections'],
      },
      { type: 'landing', label: 'landing', icon: null, fields: [] },
    ])
  })

  it('describes a site without collections and document types', async () => {
    expect(
      await describeSite({
        assetMetadata: false,
        preview: false,
        revision: null,
        locale: 'en',
      }),
    ).toMatchObject({ collections: [], documentTypes: [], revision: null })
  })
})

describe('value forms', () => {
  it('describes the form in a language', async () => {
    const form = await describeValueForm(schemaOf(ITEM), {
      locale: 'de',
      resolve: () => null,
      label: async () => 'Ruhig',
    })
    expect(form.jsonSchema).toMatchObject({
      properties: { title: expect.any(Object), slug: expect.any(Object) },
    })
    expect(form.uiSchema).toMatchObject({
      tone: { 'ui:enumNames': ['Ruhig'] },
    })
  })

  it("starts a new item from the collection's defaults and keeps a stored one's values", () => {
    expect(valueDefaults(schemaOf(ITEM), null)).toMatchObject({
      title: 'Untitled',
      featured: false,
    })
    expect(
      valueDefaults(schemaOf(ITEM), { title: 'Launch', featured: true }),
    ).toMatchObject({ title: 'Launch', featured: true })
  })

  it('answers the parsed value a save writes, or the issues with their paths', () => {
    const author = {
      $item: true,
      collection: 'authors',
      id: '6f1c2d3e-4a5b-4c6d-8e7f-9a0b1c2d3e4f',
    }
    expect(
      parseValue(schemaOf(ITEM), { title: 'Launch', slug: ' launch ', author }),
    ).toEqual({
      issues: [],
      data: { title: 'Launch', slug: 'launch', featured: false, author },
    })
    const refused = parseValue(schemaOf(ITEM), {
      title: 'Launch',
      slug: 'launch',
      author,
      starts: '2026-02',
      ends: '2026-01',
    })
    expect(refused.data).toBeNull()
    expect(refused.issues).toEqual([
      expect.objectContaining({
        path: ['ends'],
        message: 'Ends before it starts',
      }),
    ])
  })
})

describe("a document type's properties", () => {
  it("start from the type's defaults, and from a template's values", () => {
    expect(valueDefaults(schemaOf(ARTICLE), null)).toMatchObject({
      title: 'Untitled',
    })
    expect(valueDefaults(schemaOf(ARTICLE), { title: 'Weekly' })).toMatchObject(
      { title: 'Weekly' },
    )
  })

  it('parse to the value as it is, or the issues with their paths', () => {
    const value = { title: 'Launch', sections: [], stray: true }
    expect(parseValue(schemaOf(ARTICLE), value)).toEqual({
      issues: [],
      data: value,
    })
    expect(parseValue(schemaOf(ARTICLE), { title: 'L', sections: [] })).toEqual(
      {
        issues: [expect.objectContaining({ path: ['title'] })],
        data: null,
      },
    )
  })

  it('refuses a type the site lacks', () => {
    expect(() => schemaOf({ kind: 'documentType', type: 'gone' })).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    )
  })
})

describe('csv', () => {
  it('reads a file in parts split inside quotes, numbering rows across them', async () => {
    const first = await readCsvPart(authors, {
      text: '$id,name,email,shoe\r\nx,Ida,ida@test,42\r\ny,"Ma',
      reading: null,
      last: false,
    })
    expect(first).toEqual({
      items: [{ row: 1, data: { name: 'Ida', email: 'ida@test' } }],
      invalid: [],
      rest: 'y,"Ma',
      reading: {
        columns: ['$id', 'name', 'email', 'shoe'],
        delimiter: ',',
        row: 1,
      },
      unknownColumns: ['shoe'],
    })
    const second = await readCsvPart(authors, {
      text: `${first.rest}x, Jo",max@test,\r\nz,,\r\n`,
      reading: first.reading,
      last: true,
    })
    expect(second).toMatchObject({
      items: [{ row: 2, data: { name: 'Max, Jo', email: 'max@test' } }],
      invalid: [{ row: 3, issues: expect.any(Array) }],
      rest: '',
      reading: { row: 3 },
      unknownColumns: [],
    })
  })

  it('waits for the rest of a header that has not ended', async () => {
    expect(
      await readCsvPart(authors, {
        text: '$id,na',
        reading: null,
        last: false,
      }),
    ).toMatchObject({ items: [], rest: '$id,na', reading: null })
  })

  it('writes the header only in the first part', async () => {
    const item = {
      id: 'a1',
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-02T00:00:00Z',
      data: { name: 'Ida', email: 'ida@test' },
    }
    const options = { items: [item], richtext: 'json' as const }
    expect(await csvText(authors, { ...options, header: true })).toBe(
      '$id,$createdAt,$updatedAt,name,email\r\na1,2026-10-01T00:00:00Z,2026-10-02T00:00:00Z,Ida,ida@test\r\n',
    )
    expect(await csvText(authors, { ...options, header: false })).toBe(
      'a1,2026-10-01T00:00:00Z,2026-10-02T00:00:00Z,Ida,ida@test\r\n',
    )
  })
})

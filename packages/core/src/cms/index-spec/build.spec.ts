import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { asset } from '#fields/asset/asset.js'
import { link } from '#fields/link/link.js'
import { reference } from '#fields/reference/reference.js'
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'
import { defineLookup } from '#schema/lookups.js'
import { defineResolverInput } from '#schema/resolvers.js'

import { buildContentIndexSpec, ContentIndexSpecError } from './build.js'

const hotels = defineLookup({ name: 'hotels', value: z.string() })

const productInput = defineResolverInput<{ price: number }>()({
  name: 'product',
  input: field.object({ sku: field.string() }),
})

function componentSearch(props: z.ZodObject<z.ZodRawShape>) {
  return buildContentIndexSpec({ components: { hero: { props } } }).components[
    'hero'
  ]?.search.map(({ path, richtext }) => (richtext ? `rt ${path}` : path))
}

function problemsOf(build: () => unknown) {
  try {
    build()
  } catch (error) {
    if (error instanceof ContentIndexSpecError) return error.problems
    throw error
  }
  return []
}

describe('buildContentIndexSpec', () => {
  it('searches plain text and richtext by default and opted-in values only', () => {
    expect(
      componentSearch(
        z.object({
          title: field.string(),
          notes: field.string({ widget: 'textarea' }),
          body: field.richtext(),
          secret: field.password(),
          hidden: field.string({ widget: 'hidden' }),
          code: field.string({ mono: true }),
          email: field.email(),
          count: field.number(),
          flag: field.boolean(),
          kind: field.enum({ options: ['a', 'b'] }),
          color: field.color(),
          day: field.date(),
          target: link(),
          image: asset(),
          hotel: field.lookup(hotels),
          product: field.external(productInput),
          tags: field.array(field.string()),
          items: field.array(
            field.object({
              label: field.string(),
              sku: field.string({ search: false }),
            }),
          ),
          forced: field.number({ search: true }),
        }),
      ),
    ).toEqual([
      'rt $."body"',
      '$."forced"',
      '$."items"[*]."label"',
      '$."notes"',
      '$."tags"[*]',
      '$."title"',
    ])
  })

  it('filters union branches and keeps every path of a shared or wrapped field', () => {
    const address = field.object({ city: field.string() })
    const node: z.ZodType = z.object({
      name: field.string(),
      children: z.lazy(() => z.array(node)),
    })
    expect(
      componentSearch(
        z.object({
          cta: field.discriminatedUnion('kind', [
            z.object({ kind: z.literal('link'), label: field.string() }),
            z.object({
              kind: z.literal('button'),
              label: field.string(),
              nested: field.discriminatedUnion('on', [
                z.object({ on: z.literal(true), text: field.string() }),
                z.object({ on: z.literal(false), count: field.number() }),
              ]),
            }),
          ]),
          blocks: field.array(
            field.discriminatedUnion('type', [
              z.object({ type: z.literal(2), text: field.string() }),
            ]),
          ),
          either: field.union([
            z.object({ a: field.string() }),
            z.object({ b: field.string() }),
          ]),
          value: field.union([field.string(), field.number()]),
          home: address,
          work: address.optional(),
          maybe: field.string().nullable().default(null),
          tree: node,
        }),
      ),
    ).toEqual([
      '$."blocks"[*] ? (@."type" == 2)."text"',
      '$."cta" ? (@."kind" == "button")."label"',
      '$."cta" ? (@."kind" == "button")."nested" ? (@."on" == true)."text"',
      '$."cta" ? (@."kind" == "link")."label"',
      '$."either"."a"',
      '$."either"."b"',
      '$."home"."city"',
      '$."maybe"',
      '$."tree"."name"',
      '$."value"',
      '$."work"."city"',
    ])
  })

  it('derives collection values, uniqueness and the title weight', () => {
    const redirects = defineCollection({
      name: 'redirects',
      titleField: 'source',
      publishable: true,
      fields: z.object({
        source: field.string({ index: 'unique' }),
        target: link({ index: true }),
        gallery: asset({ multiple: true, index: true }),
        permanent: field.boolean({ index: true }),
        since: field.datetime({ index: true }),
        hotels: field.lookup(hotels, { multiple: true, index: true }),
        owner: field.uuid({ index: true }),
        label: field.discriminatedUnion('kind', [
          z.object({
            kind: z.literal('a'),
            text: field.string({ index: true }),
          }),
          z.object({
            kind: z.literal('b'),
            text: field.string({ index: true }),
          }),
        ]),
        note: field.string(),
      }),
    })
    const spec = buildContentIndexSpec({ collections: [redirects] })
    expect(spec.collections['redirects']).toEqual({
      dataSchema: expect.objectContaining({ type: 'object' }),
      titleField: 'source',
      publishable: true,
      publicRead: false,
      sortable: false,
      search: [
        {
          path: '$."label" ? (@."kind" == "a")."text"',
          weight: 'B',
          richtext: false,
        },
        {
          path: '$."label" ? (@."kind" == "b")."text"',
          weight: 'B',
          richtext: false,
        },
        { path: '$."note"', weight: 'B', richtext: false },
        { path: '$."source"', weight: 'A', richtext: false },
      ],
      values: [
        {
          key: 'gallery',
          kind: 'uuid',
          unique: false,
          multiple: true,
          paths: ['$."gallery"[*]."id"'],
        },
        {
          key: 'hotels',
          kind: 'text',
          unique: false,
          multiple: true,
          paths: ['$."hotels"[*]'],
        },
        {
          key: 'label.text',
          kind: 'text',
          unique: false,
          multiple: false,
          paths: [
            '$."label" ? (@."kind" == "a")."text"',
            '$."label" ? (@."kind" == "b")."text"',
          ],
        },
        {
          key: 'owner',
          kind: 'uuid',
          unique: false,
          multiple: false,
          paths: ['$."owner"'],
        },
        {
          key: 'permanent',
          kind: 'boolean',
          unique: false,
          multiple: false,
          paths: ['$."permanent"'],
        },
        {
          key: 'since',
          kind: 'time',
          unique: false,
          multiple: false,
          paths: ['$."since"'],
        },
        {
          key: 'source',
          kind: 'text',
          unique: true,
          multiple: false,
          paths: ['$."source"'],
        },
        {
          key: 'target',
          kind: 'uuid',
          unique: false,
          multiple: false,
          paths: ['$."target"."id"'],
        },
      ],
    })
  })

  it('derives indexed meta values of document types and rejects unique ones', () => {
    const meta = z.object({
      date: field.datetime({ index: true }),
      tags: field.array(field.string({ index: true })),
    })
    expect(
      problemsOf(() =>
        buildContentIndexSpec({
          documents: {
            post: {
              meta: meta.extend({ slug: field.string({ index: 'unique' }) }),
            },
          },
        }),
      ),
    ).toEqual([
      'Document type "post" field "slug": unique applies to collection fields only.',
    ])
    expect(
      buildContentIndexSpec({ documents: { post: { meta } } }).documents['post']
        ?.values,
    ).toEqual([
      {
        key: 'date',
        kind: 'time',
        unique: false,
        multiple: false,
        paths: ['$."date"'],
      },
      {
        key: 'tags',
        kind: 'text',
        unique: false,
        multiple: true,
        paths: ['$."tags"[*]'],
      },
    ])
  })

  it('defines a collection referenced by several fields once in the data schema', () => {
    const tags = defineCollection({
      name: 'tags',
      titleField: 'name',
      fields: z.object({ name: field.string() }),
    })
    const posts = defineCollection({
      name: 'posts',
      titleField: 'title',
      fields: z.object({
        title: field.string(),
        main: reference(tags),
        more: reference(tags, { multiple: true }),
      }),
    })
    const spec = buildContentIndexSpec({ collections: [tags, posts] })
    expect(spec.collections['posts']?.dataSchema).toMatchObject({
      $defs: { ItemReference_tags: { type: 'object' } },
    })
  })

  it('reports references that name another collection', () => {
    const tags = defineCollection({
      name: 'tags',
      titleField: 'name',
      fields: z.object({ name: field.string(), parent: reference('tags') }),
    })
    const posts = defineCollection({
      name: 'posts',
      titleField: 'title',
      fields: z.object({ title: field.string(), tag: reference('tags') }),
    })
    expect(() =>
      buildContentIndexSpec({
        components: {
          teaser: { props: z.object({ tag: reference('tags') }) },
        },
        collections: [tags, posts],
      }),
    ).toThrow(
      expect.objectContaining({
        problems: [
          'Component "teaser" field "tag": a reference may name only its own collection; pass the collection "tags" itself.',
          'Collection "posts" field "tag": a reference may name only its own collection; pass the collection "tags" itself.',
        ],
      }),
    )
  })

  it('reports a parentField that is no indexed single reference to its own collection', () => {
    const tags = defineCollection({
      name: 'tags',
      titleField: 'name',
      fields: z.object({ name: field.string() }),
    })
    const tree = (parent: z.ZodType) =>
      defineCollection({
        name: 'topics',
        titleField: 'name',
        parentField: 'parent',
        fields: z.object({ name: field.string(), parent }),
      })
    const problem =
      'Collection "topics": parentField "parent" must name a single reference to "topics" with index: true.'
    for (const parent of [
      reference('topics'),
      reference('topics', { index: true, multiple: true }),
      reference(tags, { index: true }),
    ]) {
      expect(
        problemsOf(() =>
          buildContentIndexSpec({ collections: [tags, tree(parent)] }),
        ),
      ).toContain(problem)
    }
  })

  it('emits the slugField of a tree and reports one outside a tree or on a non-text field', () => {
    const fields = z.object({
      name: field.string(),
      slug: field.string(),
      parent: reference('topics', { index: true }),
    })
    const tree = defineCollection({
      name: 'topics',
      titleField: 'name',
      parentField: 'parent',
      slugField: 'slug',
      fields,
    })
    expect(
      buildContentIndexSpec({ collections: [tree] }).collections['topics'],
    ).toMatchObject({ parentField: 'parent', slugField: 'slug' })
    expect(
      problemsOf(() =>
        buildContentIndexSpec({
          collections: [
            defineCollection({ ...tree, parentField: undefined }),
            defineCollection({
              ...tree,
              name: 'others',
              slugField: 'parent' as never,
            }),
          ],
        }),
      ),
    ).toEqual(
      expect.arrayContaining([
        'Collection "topics": slugField "slug" must name a top-level text field of a collection with a parentField.',
        'Collection "others": slugField "parent" must name a top-level text field of a collection with a parentField.',
      ]),
    )
  })

  it('lists the delete rules of collections and reports misplaced ones', () => {
    const tags = defineCollection({
      name: 'tags',
      titleField: 'name',
      parentField: 'parent',
      fields: z.object({
        name: field.string(),
        parent: reference('tags', { index: true, onDelete: 'remove' }),
      }),
    })
    const posts = defineCollection({
      name: 'posts',
      titleField: 'title',
      fields: z.object({
        title: field.string(),
        tags: reference(tags, { multiple: true, onDelete: 'remove' }),
        meta: z.object({ tag: reference(tags, { onDelete: 'remove' }) }),
      }),
    })
    expect(
      problemsOf(() =>
        buildContentIndexSpec({
          components: {
            teaser: {
              props: z.object({ tag: reference(tags, { onDelete: 'remove' }) }),
            },
          },
          collections: [tags, posts],
        }),
      ),
    ).toEqual([
      'Component "teaser" field "tag": onDelete applies to top-level reference fields of collections only.',
      'Collection "posts" field "meta.tag": onDelete applies to top-level reference fields of collections only.',
    ])
    const spec = buildContentIndexSpec({
      collections: [
        tags,
        defineCollection({
          ...posts,
          fields: posts.fields.omit({ meta: true }),
        }),
      ],
    })
    expect(spec.collections['tags']).toMatchObject({
      parentField: 'parent',
      deleteRules: [{ field: 'parent', target: 'tags' }],
    })
    expect(spec.collections['posts']?.deleteRules).toEqual([
      { field: 'tags', target: 'tags' },
    ])
  })

  it('collects every invalid marker', () => {
    const posts = defineCollection({
      name: 'posts',
      titleField: 'title',
      fields: z.object({
        title: field.string(),
        secret: field.string({ widget: 'password', index: true }),
        body: field.richtext({ search: true }),
        flag: field.boolean({ search: true }),
        tags: field.array(field.string({ index: 'unique' })),
        'a b': field.string({ index: true }),
        either: field.discriminatedUnion('kind', [
          z.object({
            kind: z.literal('a'),
            value: field.string({ index: true }),
          }),
          z.object({
            kind: z.literal('b'),
            value: field.number({ index: true }),
          }),
        ]),
      }),
    })
    expect(
      problemsOf(() =>
        buildContentIndexSpec({
          components: {
            hero: { props: z.object({ id: field.string({ index: true }) }) },
          },
          collections: [posts],
        }),
      ),
    ).toEqual([
      'Component "hero" field "id": index applies to collection and document meta fields only.',
      'Collection "posts" field "flag": search needs a text, number or richtext value.',
      'Collection "posts" field "secret": index needs a text, number, boolean, date or reference value.',
      'Collection "posts" field "tags.*": unique needs a single text or reference value.',
      'Collection "posts" field "a b": indexed field names may only contain letters, digits, "-" and "_".',
      'Collection "posts" field "either.value": its union branches index different kinds or uniqueness.',
    ])
  })
})

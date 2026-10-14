import { isValidElement } from 'react'

import { describe, expect, it, vi } from 'vitest'

import { itemReference } from '#fields/reference/helpers.js'
import { reference } from '#fields/reference/reference.js'
import { defineResolver, defineResolverInput, field } from '#schema'
import { defineCollection } from '#schema/collection.js'
import { defineDocument } from '#schema/document.js'

import { createResolveAction } from './create-resolve-action.js'
import {
  createPropsResolver,
  resolveCollectionItems,
  resolveDocumentItems,
} from './resolve-props.js'

const coverInput = defineResolverInput<{ alt: string }>()({
  name: 'cover',
  input: field.object({ url: field.string().default('') }),
})

const fields = field.object({
  title: field.string(),
  body: field.richtext(),
  cover: field.external(coverInput),
})

const load = vi.fn(async (inputs: { url: string }[]) =>
  inputs.map((input) => ({ alt: `alt:${input.url}` })),
)

const item = (url: string) => ({
  title: url,
  body: {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: url }] }],
  },
  cover: { url },
})

describe('createPropsResolver', () => {
  it('shapes values like props, resolving every value in one request', async () => {
    load.mockClear()
    const resolveProps = createPropsResolver(fields, {
      resolve: createResolveAction([defineResolver(coverInput, { load })]),
    })
    const [first, second] = await resolveProps([item('a'), item('b')])
    expect(load).toHaveBeenCalledTimes(1)
    expect(first!.title).toBe('a')
    expect(isValidElement(first!.body)).toBe(true)
    expect(second!.cover).toMatchObject({
      status: 'resolved',
      data: { alt: 'alt:b' },
    })
  })

  it('reports the resolver calls that failed', async () => {
    const onFailures = vi.fn()
    const resolveProps = createPropsResolver(fields, {
      resolve: createResolveAction([
        defineResolver(coverInput, {
          load: async () => {
            throw new Error('boom')
          },
        }),
      ]),
      onFailures,
    })
    const [props] = await resolveProps([item('a')])
    expect(props!.cover.status).toBe('error')
    expect(onFailures).toHaveBeenCalledWith([
      expect.objectContaining({ resolver: 'cover', fieldPath: 'cover' }),
    ])
  })

  it('sends an app resolver and the richtext assets of the same values in one request', async () => {
    const resolve = vi.fn(async (requests: { inputs: unknown[] }[]) =>
      requests.map(({ inputs }) => ({ data: inputs.map(() => ({})) })),
    )
    const withAssets = field.object({
      body: field.richtext({ assets: { accept: ['image'] } }),
      cover: field.external(coverInput),
    })
    await createPropsResolver(withAssets, { resolve })([
      {
        body: {
          type: 'doc',
          content: [
            {
              type: 'asset',
              attrs: {
                id: 'a1b2c3d4-1234-4abc-8def-1234567890ab',
                kind: 'image',
              },
            },
          ],
        },
        cover: { url: 'a' },
      },
    ])
    expect(resolve).toHaveBeenCalledOnce()
    expect(resolve.mock.calls[0]?.[0]).toHaveLength(2)
  })
})

describe('resolveCollectionItems', () => {
  const authors = defineCollection({
    name: 'authors',
    titleField: 'name',
    fields: field.object({
      name: field.string(),
      cover: field.external(coverInput),
    }),
  })
  const posts = defineCollection({
    name: 'posts',
    titleField: 'title',
    fields: field.object({
      title: field.string(),
      cover: field.external(coverInput),
      author: reference(authors),
      coauthors: reference(authors, { multiple: true }),
      hero: field.object({ by: reference(authors) }),
    }),
  })
  const author = (url: string) => ({
    id: url,
    data: { name: url, cover: { url } },
  })
  const marker = (id: string, item: unknown) => ({
    ...itemReference('authors', id),
    item,
  })

  it('shapes fields of expanded items, also nested ones, under their own props, in one request', async () => {
    load.mockClear()
    const [post] = await resolveCollectionItems(
      posts,
      [
        {
          id: 'p',
          data: {
            title: 'p',
            cover: { url: 'p' },
            author: marker('a', author('a')),
            coauthors: [marker('b', author('b')), marker('c', null)],
            hero: { by: marker('d', author('d')) },
          },
        },
      ],
      ['cover', 'author.cover', 'coauthors.cover', 'hero.by.cover'],
      { resolve: createResolveAction([defineResolver(coverInput, { load })]) },
    )
    expect(load).toHaveBeenCalledOnce()
    expect(post).toMatchObject({
      props: { cover: { data: { alt: 'alt:p' } } },
      data: {
        author: { item: { props: { cover: { data: { alt: 'alt:a' } } } } },
        coauthors: [
          { item: { props: { cover: { data: { alt: 'alt:b' } } } } },
          { item: null },
        ],
        hero: {
          by: { item: { props: { cover: { data: { alt: 'alt:d' } } } } },
        },
      },
    })
    expect(post).not.toHaveProperty('props.title')
  })
})

describe('resolveDocumentItems', () => {
  it('shapes the meta of every type with its own schema in one request per resolver', async () => {
    load.mockClear()
    const documentTypes = {
      page: defineDocument({ type: 'page', meta: fields }),
      post: defineDocument({
        type: 'post',
        meta: field.object({ cover: field.external(coverInput) }),
      }),
    }
    const [page, post, unknown] = await resolveDocumentItems(
      documentTypes,
      [
        { id: 'p', type: 'page', data: item('a') },
        { id: 'q', type: 'post', data: { cover: { url: 'b' } } },
        { id: 'r', type: null, data: {} },
      ],
      ['cover'],
      { resolve: createResolveAction([defineResolver(coverInput, { load })]) },
    )
    expect(load).toHaveBeenCalledTimes(1)
    expect(
      [page, post].map(
        (resolved) => resolved && 'props' in resolved && resolved.props,
      ),
    ).toMatchObject([
      { cover: { status: 'resolved', data: { alt: 'alt:a' } } },
      { cover: { status: 'resolved', data: { alt: 'alt:b' } } },
    ])
    expect(unknown).not.toHaveProperty('props')
  })
})

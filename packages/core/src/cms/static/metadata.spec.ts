import { describe, expect, it, vi } from 'vitest'

import {
  type DocumentTypeRegistry,
  defineDocument,
  defineResolver,
  defineResolverInput,
  field,
} from '#schema'

import { createResolveAction } from './create-resolve-action.js'
import { createDocumentMetaResolver } from './metadata.js'

interface CoverData {
  alt: string
  width: number
  height: number
}

const coverInput = defineResolverInput<CoverData>()({
  name: 'cover',
  input: field.object({ url: field.string().default('') }),
})

const pageDoc = defineDocument({
  type: 'page',
  meta: field.object({
    description: field.string({ label: 'Description' }),
    noIndex: field.boolean({ label: 'No index' }),
    tags: field.array(field.string()),
  }),
  defaultMeta: () => ({ description: 'default desc' }),
})

const mediaDoc = defineDocument({
  type: 'media',
  meta: field.object({
    title: field.string(),
    cover: field.external(coverInput),
  }),
})

const registry = {
  page: pageDoc,
  media: mediaDoc,
} satisfies DocumentTypeRegistry

const coverResolver = defineResolver(coverInput, {
  load: async (inputs) =>
    inputs.map((input) => ({
      alt: `alt:${input.url}`,
      width: 100,
      height: 50,
    })),
})

const failingResolver = defineResolver(coverInput, {
  load: async () => {
    throw new Error('boom')
  },
})

const resolve = createResolveAction({
  [coverResolver.name]: coverResolver.adapter,
})

const failingResolve = createResolveAction({
  [failingResolver.name]: failingResolver.adapter,
})

describe('createDocumentMetaResolver', () => {
  it('returns undefined for null, non-object, or missing type', async () => {
    const resolveMeta = createDocumentMetaResolver({ registry, resolve })

    expect(await resolveMeta(null)).toBeUndefined()
    expect(await resolveMeta('nope')).toBeUndefined()
    expect(await resolveMeta({ fields: { description: 'x' } })).toBeUndefined()
  })

  it('returns undefined for an unknown document type', async () => {
    const resolveMeta = createDocumentMetaResolver({ registry, resolve })

    expect(await resolveMeta({ type: 'unknown', fields: {} })).toBeUndefined()
  })

  it('applies defaultMeta and structural defaults when fields are missing', async () => {
    const resolveMeta = createDocumentMetaResolver({ registry, resolve })

    const result = await resolveMeta({ type: 'page', fields: {} })

    expect(result).toEqual({
      type: 'page',
      fields: { description: 'default desc', tags: [] },
    })
  })

  it('lets stored fields override defaultMeta', async () => {
    const resolveMeta = createDocumentMetaResolver({ registry, resolve })

    const result = await resolveMeta({
      type: 'page',
      fields: { description: 'custom', noIndex: true },
    })

    expect(result?.type).toBe('page')
    expect(result?.fields).toMatchObject({
      description: 'custom',
      noIndex: true,
      tags: [],
    })
  })

  it('resolves external meta fields through the shared resolve action', async () => {
    const resolveMeta = createDocumentMetaResolver({ registry, resolve })

    const result = await resolveMeta({
      type: 'media',
      fields: { title: 'Gallery', cover: { url: 'pic.png' } },
    })

    expect(result).toEqual({
      type: 'media',
      fields: {
        title: 'Gallery',
        cover: {
          input: { url: 'pic.png' },
          status: 'resolved',
          data: { alt: 'alt:pic.png', width: 100, height: 50 },
          error: undefined,
        },
      },
    })
  })

  it('marks an external field as error when its resolver fails', async () => {
    const resolveMeta = createDocumentMetaResolver({
      registry,
      resolve: failingResolve,
    })

    const result = await resolveMeta({
      type: 'media',
      fields: { title: 'Gallery', cover: { url: 'pic.png' } },
    })

    const fields = result?.fields as
      | { cover: { status: string; data: unknown } }
      | undefined
    expect(fields?.cover.status).toBe('error')
    expect(fields?.cover.data).toBeUndefined()
  })

  it('reports resolver failures once through onFailures', async () => {
    const onFailures = vi.fn()
    const resolveMeta = createDocumentMetaResolver({
      registry,
      resolve: failingResolve,
      onFailures,
    })

    await resolveMeta({
      type: 'media',
      fields: { title: 'Gallery', cover: { url: 'pic.png' } },
    })

    expect(onFailures).toHaveBeenCalledExactlyOnceWith([
      { resolver: 'cover', fieldPath: 'cover', message: 'boom' },
    ])
  })

  it('does not call onFailures when every field resolves', async () => {
    const onFailures = vi.fn()
    const resolveMeta = createDocumentMetaResolver({
      registry,
      resolve,
      onFailures,
    })

    await resolveMeta({
      type: 'media',
      fields: { title: 'Gallery', cover: { url: 'pic.png' } },
    })

    expect(onFailures).not.toHaveBeenCalled()
  })

  it('does not resolve an external field the author never set', async () => {
    const resolveMeta = createDocumentMetaResolver({
      registry,
      resolve: failingResolve,
    })

    const result = await resolveMeta({
      type: 'media',
      fields: { title: 'Gallery' },
    })

    expect(result).toEqual({
      type: 'media',
      fields: { title: 'Gallery', cover: {} },
    })
  })

  it('leaves external fields unresolved when no resolve action is provided', async () => {
    const resolveMeta = createDocumentMetaResolver({ registry })

    const result = await resolveMeta({
      type: 'media',
      fields: { title: 'Gallery', cover: { url: 'pic.png' } },
    })

    expect(result).toEqual({
      type: 'media',
      fields: { title: 'Gallery', cover: { url: 'pic.png' } },
    })
  })
})

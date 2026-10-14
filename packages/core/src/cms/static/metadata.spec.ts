import { describe, expect, it, vi } from 'vitest'

import {
  defineDocument,
  defineResolver,
  defineResolverInput,
  field,
} from '#schema'

import { createResolveAction } from './create-resolve-action.js'
import { resolveDocumentMeta } from './metadata.js'

const coverInput = defineResolverInput<{ alt: string }>()({
  name: 'cover',
  input: field.object({ url: field.string().default('') }),
})

const load = vi.fn(async (inputs: { url: string }[]) =>
  inputs.map((input) => ({ alt: `alt:${input.url}` })),
)

const registry = {
  page: defineDocument({
    type: 'page',
    meta: field.object({
      title: field.string(),
      noIndex: field.boolean().default(false),
      cover: field.external(coverInput),
    }),
    defaultMeta: () => ({ title: 'Untitled' }),
  }),
}

const config = {
  resolve: createResolveAction([defineResolver(coverInput, { load })]),
}

describe('resolveDocumentMeta', () => {
  it('parses meta with defaults and resolves only the external fields the author set', async () => {
    const plain = await resolveDocumentMeta(
      registry,
      { type: 'page', fields: { noIndex: true } },
      'page "a"',
      config,
    )
    const withCover = await resolveDocumentMeta(
      registry,
      { type: 'page', fields: { cover: { url: 'pic.png' } } },
      'page "a"',
      config,
    )

    expect(plain).toEqual({
      type: 'page',
      fields: { title: 'Untitled', noIndex: true },
    })
    expect(withCover?.fields.cover).toMatchObject({
      status: 'resolved',
      data: { alt: 'alt:pic.png' },
    })
    expect(load).toHaveBeenCalledOnce()
  })

  it('keeps meta that no longer fits as stored, with a warning, and skips unknown types', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const invalid = await resolveDocumentMeta(
      registry,
      { type: 'page', fields: { title: 7 } },
      'page "a"',
      config,
    )

    expect(invalid?.fields).toMatchObject({ title: 7 })
    expect(warn).toHaveBeenCalledOnce()
    expect(
      await resolveDocumentMeta(registry, { type: 'gone' }, 'page "a"', config),
    ).toBeUndefined()
    warn.mockRestore()
  })
})

import { isValidElement } from 'react'

import { describe, expect, it, vi } from 'vitest'

import { defineResolver, defineResolverInput, field } from '#schema'

import { createResolveAction } from './create-resolve-action.js'
import { createPropsResolver } from './resolve-props.js'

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
})

import { createElement } from 'react'

import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import type { ExternalFieldDescriptor } from '#schema'

import {
  externalFieldRequests,
  resolveExternalFields,
} from './resolve-external-fields.js'

const marker = { $asset: true, id: 'x', kind: 'image' }

function baseDescriptor(
  overrides: Partial<ExternalFieldDescriptor> = {},
): ExternalFieldDescriptor {
  return {
    path: ['hero'],
    resolver: 'blocks:asset',
    inputSchema: z.any(),
    refetch: 'initial',
    ...overrides,
  }
}

describe('resolveExternalFields', () => {
  it('passes the raw input through when no resolverConfig is set', async () => {
    const cachedResolve = vi.fn().mockResolvedValue({ ok: true })
    const props = { hero: marker }
    const result = await resolveExternalFields(
      props,
      externalFieldRequests(props, [baseDescriptor()]),
      cachedResolve,
    )
    expect(cachedResolve).toHaveBeenCalledWith('blocks:asset', marker)
    expect(result['hero']).toEqual({
      input: marker,
      status: 'resolved',
      data: { ok: true },
      error: undefined,
    })
  })

  it('wraps the input with resolverConfig and applies select', async () => {
    const cachedResolve = vi
      .fn()
      .mockImplementation((_name, input) => Promise.resolve({ echoed: input }))
    const config = { image: { widths: [400] } }
    const select = vi.fn((resolved: unknown) => ({
      projected: resolved,
    }))

    const props = { hero: marker }
    const result = await resolveExternalFields(
      props,
      externalFieldRequests(props, [
        baseDescriptor({ resolverConfig: config, select }),
      ]),
      cachedResolve,
    )

    expect(cachedResolve).toHaveBeenCalledWith('blocks:asset', {
      value: marker,
      config,
    })
    expect(select).toHaveBeenCalledWith(
      { echoed: { value: marker, config } },
      marker,
    )
    // stored input is the raw marker, not the wrapped resolver input
    expect(result['hero']).toEqual({
      input: marker,
      status: 'resolved',
      data: { projected: { echoed: { value: marker, config } } },
      error: undefined,
    })
  })

  it('passes rendered richtext React elements through by reference', async () => {
    const cachedResolve = vi.fn().mockResolvedValue({ ok: true })
    const body = createElement('div', {}, 'rendered richtext')

    const props = { hero: marker, body, nested: { deep: body } }
    const result = await resolveExternalFields(
      props,
      externalFieldRequests(props, [baseDescriptor()]),
      cachedResolve,
    )

    expect(result['body']).toBe(body)
    expect((result['nested'] as { deep: unknown }).deep).toBe(body)
    expect(result['hero']).toMatchObject({ status: 'resolved' })
  })
})

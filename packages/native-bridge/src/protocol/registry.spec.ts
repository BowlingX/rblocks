import { expect, it } from 'vitest'
import * as z from 'zod'

import { described, named, nameOnce, protocolRegistry } from './registry.js'

it('describes a copy and leaves the shared schema alone', () => {
  const shared = named('RegistrySpecShared', z.string(), 'Shared text.')
  const copy = described(shared, 'Local text.')
  expect(copy).not.toBe(shared)
  expect(protocolRegistry.get(shared)).toEqual({
    id: 'RegistrySpecShared',
    description: 'Shared text.',
  })
  expect(protocolRegistry.get(copy)).toEqual({ description: 'Local text.' })
})

it('keeps the id of a named schema', () => {
  const schema = named('RegistrySpecSample', z.number())
  nameOnce(schema, 'RegistrySpecOther')
  expect(protocolRegistry.get(schema)?.id).toBe('RegistrySpecSample')
  const unnamed = z.boolean()
  nameOnce(unnamed, 'RegistrySpecUnnamed')
  expect(protocolRegistry.get(unnamed)?.id).toBe('RegistrySpecUnnamed')
})

import { expect, it } from 'vitest'

import { exampleSharer, hoistDefs } from './shared-parts.js'

const ref = (name: string) => ({ $ref: `#/$defs/${name}` })

it('lists a definition the schemas agree on once and keeps a conflicting one local', () => {
  const asset = { type: 'object' }
  const { schemas, $defs } = hoistDefs([
    {
      properties: { image: ref('Asset') },
      $defs: { Asset: asset, Item: { const: 'a' } },
    },
    {
      properties: { cover: ref('Asset') },
      $defs: { Asset: asset, Item: { const: 'b' } },
    },
    { properties: { title: { type: 'string' } } },
  ])
  expect($defs).toEqual({ Asset: asset })
  expect(schemas).toEqual([
    { properties: { image: ref('Asset') }, $defs: { Item: { const: 'a' } } },
    { properties: { cover: ref('Asset') }, $defs: { Item: { const: 'b' } } },
    { properties: { title: { type: 'string' } } },
  ])
})

it('shares an example several entries carry and leaves a unique one inline', () => {
  const doc = { type: 'doc', content: [] }
  const entries = [
    { path: 'a', example: doc },
    { path: 'b', example: { ...doc } },
    { path: 'c', example: { type: 'doc' } },
  ]
  const sharer = exampleSharer(entries)
  expect(entries.map((entry) => sharer.share(entry))).toEqual([
    { path: 'a', example: { $ref: '#/examples/e1' } },
    { path: 'b', example: { $ref: '#/examples/e1' } },
    { path: 'c', example: { type: 'doc' } },
  ])
  expect(sharer.examples).toEqual({ e1: doc })
})

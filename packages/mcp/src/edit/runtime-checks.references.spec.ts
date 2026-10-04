import { expect, it } from 'vitest'

import type { EditOp } from './ops.js'

import {
  PAGE_ROW,
  PAGE_TARGET,
  READY_IMAGE,
  READY_IMAGE_MARKER,
  UNKNOWN_ID,
} from './__fixtures__/resolutions.js'
import { check, makeDoc } from './__fixtures__/runtime-check-doc.js'

it('builds an asset reference from a bare id', () => {
  const doc = makeDoc()
  const hero = doc.addNode('root', 'hero')
  const op: EditOp = {
    op: 'set_props',
    node: hero,
    patch: { image: READY_IMAGE.id },
  }
  expect(check(doc, op)).toEqual([])
  expect(op.patch['image']).toEqual(READY_IMAGE_MARKER)
})

it('rebuilds the marker a caller supplied rather than trusting it', () => {
  const doc = makeDoc()
  const hero = doc.addNode('root', 'hero')
  const op: EditOp = {
    op: 'set_props',
    node: hero,
    patch: {
      image: {
        $asset: true,
        id: READY_IMAGE.id,
        kind: 'video',
        width: 10,
      },
    },
  }
  expect(check(doc, op)).toEqual([])
  expect(op.patch['image']).toEqual(READY_IMAGE_MARKER)
})

it('builds a page link from a tree row id', () => {
  const doc = makeDoc()
  const hero = doc.addNode('root', 'hero')
  const op: EditOp = {
    op: 'set_props',
    node: hero,
    patch: { cta: PAGE_ROW },
  }
  expect(check(doc, op)).toEqual([])
  expect(op.patch['cta']).toEqual({
    $link: true,
    id: PAGE_TARGET.documentId,
    slugPath: PAGE_TARGET.slugPath,
  })
})

it('clears a reference with null', () => {
  const doc = makeDoc()
  const hero = doc.addNode('root', 'hero')
  const op: EditOp = {
    op: 'set_props',
    node: hero,
    patch: { image: null },
  }
  expect(check(doc, op)).toEqual([])
  expect(op.patch['image']).toBeNull()
})

it('resolves creation props too', () => {
  const doc = makeDoc()
  const op: EditOp = {
    op: 'add_component',
    parent: 'root',
    type: 'hero',
    props: { image: { id: READY_IMAGE.id } },
  }
  expect(check(doc, op)).toEqual([])
  expect(op.props?.['image']).toMatchObject({ $asset: true, kind: 'image' })
})

it('says only that an id resolves to nothing', () => {
  const doc = makeDoc()
  const hero = doc.addNode('root', 'hero')
  const problems = check(doc, {
    op: 'set_props',
    node: hero,
    patch: { image: UNKNOWN_ID },
  })
  expect(problems).toHaveLength(1)
  expect(problems[0]?.message).toContain('is not in the library')
})

it('refuses a link id that is not a page row', () => {
  const doc = makeDoc()
  const hero = doc.addNode('root', 'hero')
  const problems = check(doc, {
    op: 'set_props',
    node: hero,
    patch: { cta: PAGE_TARGET.documentId },
  })
  expect(problems[0]?.message).toContain('is not a row id')
})

it('refuses a patch that addresses a field inside a reference', () => {
  const doc = makeDoc()
  const hero = doc.addNode('root', 'hero')
  const problems = check(doc, {
    op: 'set_props',
    node: hero,
    patch: { 'image.id': READY_IMAGE.id },
  })
  expect(problems[0]?.message).toContain(
    'addresses a field inside an asset reference',
  )
  expect(problems[0]?.message).toContain('{"image": "<id>"}')
  expect(problems[1]?.message).toContain('would not be valid')
  expect(problems[1]?.message).toContain('at kind')
})

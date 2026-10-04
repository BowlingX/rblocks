import { expect, it } from 'vitest'

import { check, makeDoc } from './__fixtures__/runtime-check-doc.js'

it('allows a legal move into a slot', () => {
  const doc = makeDoc()
  const slider = doc.addNode('root', 'slider')
  const hero = doc.addNode('root', 'hero')
  expect(
    check(doc, {
      op: 'move',
      node: hero,
      target: slider,
      position: 'inside',
      slot: 'slides',
    }),
  ).toEqual([])
})

it('refuses a move into the node itself or its own subtree', () => {
  const doc = makeDoc()
  const outer = doc.addNode('root', 'stack')
  const inner = doc.addNode(`${outer}:children`, 'stack')
  expect(
    check(doc, {
      op: 'move',
      node: outer,
      target: inner,
      position: 'inside',
    })[0]?.message,
  ).toContain('into its own subtree')
  expect(
    check(doc, {
      op: 'move',
      node: outer,
      target: outer,
      position: 'inside',
    })[0]?.message,
  ).toContain('into its own subtree')
})

it('refuses a target that has no slots', () => {
  const doc = makeDoc()
  const hero = doc.addNode('root', 'hero')
  const other = doc.addNode('root', 'hero')
  expect(
    check(doc, {
      op: 'move',
      node: hero,
      target: other,
      position: 'inside',
    })[0]?.message,
  ).toContain('declares no slots')
})

it('refuses an unknown slot name', () => {
  const doc = makeDoc()
  const slider = doc.addNode('root', 'slider')
  const hero = doc.addNode('root', 'hero')
  expect(
    check(doc, {
      op: 'move',
      node: hero,
      target: slider,
      position: 'inside',
      slot: 'nope',
    })[0]?.message,
  ).toContain('has no slot "nope"')
})

it('refuses a target that does not exist, and the root as a target', () => {
  const doc = makeDoc()
  const hero = doc.addNode('root', 'hero')
  expect(
    check(doc, {
      op: 'move',
      node: hero,
      target: 'gone',
      position: 'after',
    })[0]?.message,
  ).toContain('No node "gone"')
  expect(
    check(doc, {
      op: 'move',
      node: hero,
      target: 'root',
      position: 'inside',
    })[0]?.message,
  ).toContain('root cannot be a move target')
})

it('refuses a type the destination slot does not accept', () => {
  const doc = makeDoc()
  const slider = doc.addNode('root', 'slider')
  const other = doc.addNode('root', 'slider')
  expect(
    check(doc, {
      op: 'move',
      node: other,
      target: slider,
      position: 'inside',
      slot: 'slides',
    })[0]?.message,
  ).toContain('not an allowed child')
})

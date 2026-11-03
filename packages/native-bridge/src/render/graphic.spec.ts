import { createElement } from 'react'

import { Atom } from 'lucide-react'
import { expect, it } from 'vitest'

import { graphicOf } from './graphic.js'

it('serializes an svg icon as standalone markup', async () => {
  const graphic = await graphicOf(createElement(Atom))
  expect(graphic?.svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/u)
  expect(graphic?.svg).toMatch(/<\/svg>$/u)
})

it('adds the svg namespace when the element has none', async () => {
  expect(
    await graphicOf(
      createElement('svg', { viewBox: '0 0 1 1' }, createElement('path')),
    ),
  ).toEqual({
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path></path></svg>',
  })
})

it('has no graphic for anything but one svg', async () => {
  expect(await graphicOf('Text')).toBeNull()
  expect(await graphicOf(createElement('span', null, 'icon'))).toBeNull()
  expect(await graphicOf(null)).toBeNull()
})

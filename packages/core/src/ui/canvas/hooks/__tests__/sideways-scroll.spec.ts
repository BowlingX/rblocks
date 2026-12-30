import { expect, it } from 'vitest'

import { sidewaysScroller } from '../sideways-scroll.js'

it('leaves out the page itself, which a canvas frame never scrolls', () => {
  const page = document.implementation.createHTMLDocument()
  page.body.innerHTML = '<div><p></p></div>'
  const box = page.body.firstElementChild as HTMLElement
  for (const element of [box, page.body, page.documentElement]) {
    element.style.overflowX = 'auto'
    Object.defineProperties(element, {
      scrollWidth: { value: 300 },
      clientWidth: { value: 100 },
    })
  }
  const over = (target: Element) =>
    sidewaysScroller({ target, currentTarget: page } as unknown as Event, 40, 0)
  expect(over(box.firstElementChild!)).toBe(box)
  expect(over(page.body)).toBeNull()
})

import '@testing-library/jest-dom/vitest'
import 'css.escape'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// Increase the default timeout for CI runners
configure({ asyncUtilTimeout: 5000 })

afterEach(cleanup)

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Element.prototype.scrollIntoView = () => {}

if (typeof Range !== 'undefined') {
  Range.prototype.getClientRects = () =>
    ({
      length: 0,
      item: () => null,
      [Symbol.iterator]: () => [][Symbol.iterator](),
    }) as DOMRectList
  Range.prototype.getBoundingClientRect = () =>
    ({
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      toJSON: () => ({}),
    }) as DOMRect
}

Element.prototype.getClientRects = function () {
  const rect = this.getBoundingClientRect()
  return {
    length: 1,
    item: (index: number) => (index === 0 ? rect : null),
    [Symbol.iterator]: () => [rect][Symbol.iterator](),
  } as DOMRectList
}

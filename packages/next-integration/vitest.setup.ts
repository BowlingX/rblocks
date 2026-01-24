import '@testing-library/jest-dom/vitest';

// Mock ResizeObserver
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Mock scrollIntoView (not implemented in JSDOM)
Element.prototype.scrollIntoView = () => {};

// Mock getClientRects (required by ProseMirror/TipTap)
if (typeof Range !== 'undefined') {
  Range.prototype.getClientRects = () =>
    ({
      length: 0,
      item: () => null,
      [Symbol.iterator]: () => [][Symbol.iterator](),
    }) as DOMRectList;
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
    }) as DOMRect;
}

// Mock Element.getClientRects (required by ProseMirror)
Element.prototype.getClientRects = function () {
  const rect = this.getBoundingClientRect();
  return {
    length: 1,
    item: (index: number) => (index === 0 ? rect : null),
    [Symbol.iterator]: () => [rect][Symbol.iterator](),
  } as DOMRectList;
};

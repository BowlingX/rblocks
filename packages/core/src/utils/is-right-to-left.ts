export const isRightToLeft = (element: Element) =>
  getComputedStyle(element).direction === 'rtl'

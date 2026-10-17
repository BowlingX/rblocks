const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

/** The `index`-th sibling key in ascending order, as a fractional-indexing integer key (`a0`, `b10`, `c100`). */
export function orderKey(index: number) {
  const width = index < 62 ? 1 : index < 62 ** 2 ? 2 : 3
  let rest = index
  let digits = ''
  for (let i = 0; i < width; i++) {
    digits = DIGITS[rest % 62] + digits
    rest = Math.floor(rest / 62)
  }
  return String.fromCodePoint(96 + width) + digits
}

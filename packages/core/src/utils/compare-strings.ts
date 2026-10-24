/** Orders strings by UTF-16 code units, as `Array.prototype.sort` and fractional index keys do; unlike `localeCompare`. */
export function compareStrings(a: string, b: string) {
  if (a < b) return -1
  return a > b ? 1 : 0
}

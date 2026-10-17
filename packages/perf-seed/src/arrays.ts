export function times<T>(count: number, make: (index: number) => T) {
  return Array.from({ length: count }, (_, index) => make(index))
}

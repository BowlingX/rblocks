export function setsEqual<T>(a: ReadonlySet<T>, b: ReadonlySet<T>) {
  if (a === b) return true
  return a.size === b.size && a.isSubsetOf(b)
}

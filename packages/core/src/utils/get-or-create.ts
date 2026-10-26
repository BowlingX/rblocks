interface Store<K, V> {
  get(key: K): V | undefined
  set(key: K, value: V): unknown
}

export function getOrCreate<K, V>(store: Store<K, V>, key: K, create: () => V) {
  const existing = store.get(key)
  if (existing !== undefined) return existing
  const value = create()
  store.set(key, value)
  return value
}

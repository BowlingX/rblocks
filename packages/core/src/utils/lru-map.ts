export class LRUMap<K, V> {
  private map = new Map<K, V>()
  private readonly capacity: number

  constructor(capacity: number) {
    if (capacity < 1) throw new RangeError('LRUMap capacity must be at least 1')
    this.capacity = capacity
  }

  get size() {
    return this.map.size
  }

  has(key: K) {
    return this.map.has(key)
  }

  get(key: K): V | undefined {
    const value = this.map.get(key)
    if (value === undefined && !this.map.has(key)) return undefined
    this.map.delete(key)
    this.map.set(key, value as V)
    return value
  }

  set(key: K, value: V): this {
    if (this.map.has(key)) {
      this.map.delete(key)
    } else if (this.map.size >= this.capacity) {
      const oldest = this.map.keys().next().value as K
      this.map.delete(oldest)
    }
    this.map.set(key, value)
    return this
  }

  delete(key: K) {
    return this.map.delete(key)
  }

  clear() {
    this.map.clear()
  }

  keys() {
    return this.map.keys()
  }

  values() {
    return this.map.values()
  }

  entries() {
    return this.map.entries()
  }

  [Symbol.iterator]() {
    return this.map[Symbol.iterator]()
  }
}

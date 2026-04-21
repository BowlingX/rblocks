import { describe, expect, it } from 'vitest'

import { LRUMap } from './lru-map.js'

describe('LRUMap', () => {
  it('throws on capacity < 1', () => {
    expect(() => new LRUMap(0)).toThrow(RangeError)
    expect(() => new LRUMap(-1)).toThrow(RangeError)
  })

  it('stores and retrieves values', () => {
    const map = new LRUMap<string, number>(3)
    map.set('a', 1)
    map.set('b', 2)
    expect(map.get('a')).toBe(1)
    expect(map.get('b')).toBe(2)
    expect(map.size).toBe(2)
  })

  it('evicts the least recently used entry when over capacity', () => {
    const map = new LRUMap<string, number>(2)
    map.set('a', 1)
    map.set('b', 2)
    map.set('c', 3)
    expect(map.has('a')).toBe(false)
    expect(map.get('b')).toBe(2)
    expect(map.get('c')).toBe(3)
    expect(map.size).toBe(2)
  })

  it('reading a key makes it most recently used', () => {
    const map = new LRUMap<string, number>(2)
    map.set('a', 1)
    map.set('b', 2)
    map.get('a')
    map.set('c', 3)
    expect(map.has('a')).toBe(true)
    expect(map.has('b')).toBe(false)
    expect(map.has('c')).toBe(true)
  })

  it('overwriting a key refreshes its position', () => {
    const map = new LRUMap<string, number>(2)
    map.set('a', 1)
    map.set('b', 2)
    map.set('a', 10)
    map.set('c', 3)
    expect(map.has('b')).toBe(false)
    expect(map.get('a')).toBe(10)
    expect(map.get('c')).toBe(3)
  })

  it('returns undefined for missing keys', () => {
    const map = new LRUMap<string, number>(2)
    expect(map.get('x')).toBeUndefined()
  })

  it('handles undefined as a stored value', () => {
    const map = new LRUMap<string, undefined>(2)
    map.set('a', undefined)
    expect(map.has('a')).toBe(true)
    expect(map.get('a')).toBeUndefined()
  })

  it('delete removes a key', () => {
    const map = new LRUMap<string, number>(3)
    map.set('a', 1)
    map.set('b', 2)
    expect(map.delete('a')).toBe(true)
    expect(map.has('a')).toBe(false)
    expect(map.delete('a')).toBe(false)
    expect(map.size).toBe(1)
  })

  it('clear removes all entries', () => {
    const map = new LRUMap<string, number>(3)
    map.set('a', 1)
    map.set('b', 2)
    map.clear()
    expect(map.size).toBe(0)
    expect(map.has('a')).toBe(false)
  })

  it('iterates entries in insertion order (oldest first)', () => {
    const map = new LRUMap<string, number>(5)
    map.set('a', 1)
    map.set('b', 2)
    map.set('c', 3)
    expect([...map.keys()]).toEqual(['a', 'b', 'c'])
    expect([...map.values()]).toEqual([1, 2, 3])
    expect([...map.entries()]).toEqual([
      ['a', 1],
      ['b', 2],
      ['c', 3],
    ])
  })

  it('is iterable with for-of', () => {
    const map = new LRUMap<string, number>(3)
    map.set('x', 10)
    map.set('y', 20)
    const collected: [string, number][] = []
    for (const entry of map) collected.push(entry)
    expect(collected).toEqual([
      ['x', 10],
      ['y', 20],
    ])
  })

  it('works with non-string keys', () => {
    const key1 = { id: 1 }
    const key2 = { id: 2 }
    const key3 = { id: 3 }
    const map = new LRUMap<object, string>(2)
    map.set(key1, 'a')
    map.set(key2, 'b')
    map.set(key3, 'c')
    expect(map.has(key1)).toBe(false)
    expect(map.get(key2)).toBe('b')
    expect(map.get(key3)).toBe('c')
  })

  it('capacity of 1 always keeps only the latest entry', () => {
    const map = new LRUMap<string, number>(1)
    map.set('a', 1)
    map.set('b', 2)
    expect(map.size).toBe(1)
    expect(map.has('a')).toBe(false)
    expect(map.get('b')).toBe(2)
  })
})

import { getSchema } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { get, set } from 'es-toolkit/compat'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  prosemirrorJSONToYXmlFragment,
  yXmlFragmentToProseMirrorRootNode,
} from 'y-prosemirror'
import * as Y from 'yjs'
import {
  createYMapProxy,
  getFragmentId,
  getPlaceholderRef,
  idToFragment,
  isRichText,
  isRichTextPlaceholder,
  type ProxyConfig,
  RICH_TEXT_PLACEHOLDER,
  RichText,
  serializeWithFragments,
  type YArrayProxy,
} from './proxy'

const pmSchema = getSchema([StarterKit.configure({ undoRedo: false })])

describe('Yjs Proxy', () => {
  let doc: Y.Doc
  let config: ProxyConfig

  beforeEach(() => {
    doc = new Y.Doc()
    config = { doc }
  })

  describe('createYMapProxy', () => {
    describe('basic operations', () => {
      it('should return undefined on unsupported keys', () => {
        const ymap = doc.getMap('myMap')
        ymap.set('name', 'John')
        ymap.set('array', Y.Array.from([1, 2, 3]))

        const proxy = createYMapProxy<{
          name: string
          array: unknown[]
        }>(ymap, config)

        // @ts-expect-error: unsupported operation, testing that throws
        expect(proxy.array.someKey).toBeUndefined()
      })

      it('should coerce type', () => {
        const ymap = doc.getMap('test')
        ymap.set('name', 'John')
        ymap.set('array', Y.Array.from([1, 2, 3]))

        const proxy = createYMapProxy<{
          name: string
          array: number[]
        }>(ymap, config)

        expect(`${proxy}`).toBe('[YMapProxy {"name":"John","array":[1,2,3]}]')

        expect(`${proxy.array}`).toBe('1,2,3')

        expect(proxy.array.toString()).toBe('1,2,3')
      })
      it('should get primitive values from Y.Map', () => {
        const ymap = doc.getMap('test')
        ymap.set('name', 'John')
        ymap.set('age', 30)
        ymap.set('active', true)

        const proxy = createYMapProxy<{
          name: string
          age: number
          active: boolean
        }>(ymap, config)

        expect(proxy.name).toBe('John')
        expect(proxy.age).toBe(30)
        expect(proxy.active).toBe(true)
      })

      it('should set primitive values to Y.Map', () => {
        const ymap = doc.getMap('test')
        const proxy = createYMapProxy<{ name: string; count: number }>(
          ymap,
          config,
        )

        proxy.name = 'Alice'
        proxy.count = 42

        expect(ymap.get('name')).toBe('Alice')
        expect(ymap.get('count')).toBe(42)
      })

      it('should delete properties from Y.Map', () => {
        const ymap = doc.getMap('test')
        ymap.set('toRemove', 'value')
        const proxy = createYMapProxy<{ toRemove?: string }>(ymap, config)

        expect(ymap.has('toRemove')).toBe(true)
        delete proxy.toRemove
        expect(ymap.has('toRemove')).toBe(false)
      })

      it('should check property existence with "in" operator', () => {
        const ymap = doc.getMap('test')
        ymap.set('exists', 'yes')
        const proxy = createYMapProxy<{ exists?: string; missing?: string }>(
          ymap,
          config,
        )

        expect('exists' in proxy).toBe(true)
        expect('missing' in proxy).toBe(false)
      })

      it('should enumerate keys with Object.keys()', () => {
        const ymap = doc.getMap('test')
        ymap.set('a', 1)
        ymap.set('b', 2)
        ymap.set('c', 3)
        const proxy = createYMapProxy<{ a: number; b: number; c: number }>(
          ymap,
          config,
        )

        const keys = Object.keys(proxy)
        expect(keys).toContain('a')
        expect(keys).toContain('b')
        expect(keys).toContain('c')
        expect(keys).toHaveLength(3)
      })

      it('should return undefined for missing properties', () => {
        const ymap = doc.getMap('test')
        const proxy = createYMapProxy<{ missing?: string }>(ymap, config)

        expect(proxy.missing).toBeUndefined()
      })
    })

    describe('nested objects', () => {
      it('should return proxy for nested Y.Map', () => {
        const ymap = doc.getMap('test')
        // First set the nested map, then populate it (integrated first)
        const nested = new Y.Map<unknown>([['value', 'nested-value']])
        ymap.set('nested', nested)

        const proxy = createYMapProxy<{ nested: { value: string } }>(
          ymap,
          config,
        )

        expect(proxy.nested.value).toBe('nested-value')
      })

      it('should convert plain objects to Y.Map when setting', () => {
        const ymap = doc.getMap('test')
        const proxy = createYMapProxy<{ nested: { x: number; y: number } }>(
          ymap,
          config,
        )

        proxy.nested = { x: 10, y: 20 }

        const nested = ymap.get('nested') as Y.Map<unknown>
        expect(nested).toBeInstanceOf(Y.Map)
        expect(nested.get('x')).toBe(10)
        expect(nested.get('y')).toBe(20)
      })

      it('should handle deeply nested objects', () => {
        const ymap = doc.getMap('test')
        const proxy = createYMapProxy<{
          level1: { level2: { level3: { value: string } } }
        }>(ymap, config)

        proxy.level1 = { level2: { level3: { value: 'deep' } } }

        expect(proxy.level1.level2.level3.value).toBe('deep')
      })
    })

    describe('arrays', () => {
      it('should return proxy for nested Y.Array', () => {
        const ymap = doc.getMap('test')
        // Create array with initial values using Y.Array.from()
        const arr = Y.Array.from([1, 2, 3])
        ymap.set('items', arr)

        const proxy = createYMapProxy<{ items: number[] }>(ymap, config)

        expect(proxy.items[0]).toBe(1)
        expect(proxy.items[1]).toBe(2)
        expect(proxy.items[2]).toBe(3)
        expect(proxy.items.length).toBe(3)
      })

      it('should convert plain arrays to Y.Array when setting', () => {
        const ymap = doc.getMap('test')
        const proxy = createYMapProxy<{ items: string[] }>(ymap, config)

        proxy.items = ['a', 'b', 'c']

        const arr = ymap.get('items') as Y.Array<unknown>
        expect(arr).toBeInstanceOf(Y.Array)
        expect(arr.length).toBe(3)
        expect(arr.get(0)).toBe('a')
      })
    })

    describe('caching', () => {
      it('should return the same proxy instance for the same Y.Map', () => {
        const ymap = doc.getMap('test')

        const proxy1 = createYMapProxy(ymap, config)
        const proxy2 = createYMapProxy(ymap, config)

        expect(proxy1).toBe(proxy2)
      })
    })

    describe('serialization', () => {
      it('should support toJSON()', () => {
        const ymap = doc.getMap('test')
        ymap.set('a', 1)
        ymap.set('b', 'text')
        const proxy = createYMapProxy<{ a: number; b: string }>(ymap, config)

        expect(proxy.toJSON()).toEqual({ a: 1, b: 'text' })
      })

      it('should support JSON.stringify()', () => {
        const ymap = doc.getMap('test')
        ymap.set('key', 'value')
        const proxy = createYMapProxy<{ key: string }>(ymap, config)

        expect(JSON.stringify(proxy)).toBe('{"key":"value"}')
      })

      it('should return correct Symbol.toStringTag', () => {
        const ymap = doc.getMap('test')
        const proxy = createYMapProxy(ymap, config)

        expect(Object.prototype.toString.call(proxy)).toBe('[object YMapProxy]')
      })

      it('should report toJSON exists via "in" operator', () => {
        const ymap = doc.getMap('test')
        const proxy = createYMapProxy(ymap, config)

        expect('toJSON' in proxy).toBe(true)
      })

      it('should report Symbol.toStringTag exists via "in" operator', () => {
        const ymap = doc.getMap('test')
        const proxy = createYMapProxy(ymap, config)

        expect(Symbol.toStringTag in proxy).toBe(true)
      })
    })
  })

  describe('Y.Array proxy', () => {
    // Helper that creates an integrated array proxy
    function createArrayProxy<T>(initialValues: T[] = []): YArrayProxy<T> {
      const ymap = doc.getMap('wrapper')
      // Create array with initial values - cast needed for Y.Array.from's strict types
      const arr = Y.Array.from(initialValues as Y.ContentType[])
      ymap.set('arr', arr)
      const proxy = createYMapProxy<{ arr: YArrayProxy<T> }>(ymap, config)
      return proxy.arr
    }

    // Helper for getting the underlying Y.Array
    function getUnderlyingArray(): Y.Array<unknown> {
      const ymap = doc.getMap('wrapper')
      return ymap.get('arr') as Y.Array<unknown>
    }

    describe('basic operations', () => {
      it('should access elements by index', () => {
        const proxy = createArrayProxy([10, 20, 30])

        expect(proxy[0]).toBe(10)
        expect(proxy[1]).toBe(20)
        expect(proxy[2]).toBe(30)
      })

      it('should return correct length', () => {
        const proxy = createArrayProxy([1, 2, 3, 4, 5])

        expect(proxy.length).toBe(5)
      })

      it('should set elements by index', () => {
        const proxy = createArrayProxy([1, 2, 3])

        proxy[1] = 99

        const arr = getUnderlyingArray()
        expect(arr.get(1)).toBe(99)
        expect(proxy[1]).toBe(99)
      })
    })

    describe('push', () => {
      it('should push single item', () => {
        const proxy = createArrayProxy<number>([])

        proxy.push(42)

        const arr = getUnderlyingArray()
        expect(arr.length).toBe(1)
        expect(arr.get(0)).toBe(42)
      })

      it('should push multiple items', () => {
        const proxy = createArrayProxy<number>([])

        proxy.push(1, 2, 3)

        const arr = getUnderlyingArray()
        expect(arr.length).toBe(3)
      })

      it('should return new length', () => {
        const proxy = createArrayProxy([1])

        const newLength = proxy.push(2, 3)

        expect(newLength).toBe(3)
      })
    })

    describe('pop', () => {
      it('should remove and return last element', () => {
        const proxy = createArrayProxy([1, 2, 3])

        const popped = proxy.pop()

        const arr = getUnderlyingArray()
        expect(popped).toBe(3)
        expect(arr.length).toBe(2)
      })

      it('should return undefined for empty array', () => {
        const proxy = createArrayProxy<number>([])

        expect(proxy.pop()).toBeUndefined()
      })
    })

    describe('shift', () => {
      it('should remove and return first element', () => {
        const proxy = createArrayProxy([1, 2, 3])

        const shifted = proxy.shift()

        const arr = getUnderlyingArray()
        expect(shifted).toBe(1)
        expect(arr.length).toBe(2)
        expect(arr.get(0)).toBe(2)
      })

      it('should return undefined for empty array', () => {
        const proxy = createArrayProxy<number>([])

        expect(proxy.shift()).toBeUndefined()
      })
    })

    describe('unshift', () => {
      it('should add items to the beginning', () => {
        const proxy = createArrayProxy([3])

        proxy.unshift(1, 2)

        const arr = getUnderlyingArray()
        expect(arr.length).toBe(3)
        expect(arr.get(0)).toBe(1)
        expect(arr.get(1)).toBe(2)
        expect(arr.get(2)).toBe(3)
      })

      it('should return new length', () => {
        const proxy = createArrayProxy([1])

        const newLength = proxy.unshift(0)

        expect(newLength).toBe(2)
      })
    })

    describe('splice', () => {
      it('should delete elements', () => {
        const proxy = createArrayProxy([1, 2, 3, 4, 5])

        const deleted = proxy.splice(1, 2)

        const arr = getUnderlyingArray()
        expect(deleted).toEqual([2, 3])
        expect(arr.length).toBe(3)
        expect(arr.toJSON()).toEqual([1, 4, 5])
      })

      it('should insert elements', () => {
        const proxy = createArrayProxy([1, 4])

        proxy.splice(1, 0, 2, 3)

        const arr = getUnderlyingArray()
        expect(arr.toJSON()).toEqual([1, 2, 3, 4])
      })

      it('should replace elements', () => {
        const proxy = createArrayProxy([1, 2, 3])

        proxy.splice(1, 1, 99)

        const arr = getUnderlyingArray()
        expect(arr.toJSON()).toEqual([1, 99, 3])
      })
    })

    describe('iteration methods', () => {
      it('should support for...of iteration', () => {
        const proxy = createArrayProxy([1, 2, 3])

        const result: number[] = []
        for (const item of proxy) {
          result.push(item)
        }

        expect(result).toEqual([1, 2, 3])
      })

      it('should support map()', () => {
        const proxy = createArrayProxy([1, 2, 3])

        const doubled = proxy.map((x) => x * 2)

        expect(doubled).toEqual([2, 4, 6])
      })

      it('should support filter()', () => {
        const proxy = createArrayProxy([1, 2, 3, 4, 5])

        const evens = proxy.filter((x) => x % 2 === 0)

        expect(evens).toEqual([2, 4])
      })

      it('should support find()', () => {
        const proxy = createArrayProxy([{ id: 1 }, { id: 2 }, { id: 3 }])

        const found = proxy.find((x) => x.id === 2)

        expect(found?.id).toBe(2)
      })

      it('should return undefined from find() when not found', () => {
        const proxy = createArrayProxy([1, 2, 3])

        expect(proxy.find((x) => x > 100)).toBeUndefined()
      })

      it('should support findIndex()', () => {
        const proxy = createArrayProxy([10, 20, 30])

        expect(proxy.findIndex((x) => x === 20)).toBe(1)
        expect(proxy.findIndex((x) => x === 100)).toBe(-1)
      })

      it('should support indexOf()', () => {
        const proxy = createArrayProxy([10, 20, 30, 20, 40])

        expect(proxy.indexOf(20)).toBe(1)
        expect(proxy.indexOf(30)).toBe(2)
        expect(proxy.indexOf(100)).toBe(-1)
        expect(proxy.indexOf(20, 2)).toBe(3)
        expect(proxy.indexOf(20, -3)).toBe(3)
        expect(proxy.indexOf(10, 1)).toBe(-1)
      })

      it('should support forEach()', () => {
        const proxy = createArrayProxy([1, 2, 3])

        const result: number[] = []
        proxy.forEach((x) => void result.push(x))

        expect(result).toEqual([1, 2, 3])
      })

      it('should support some()', () => {
        const proxy = createArrayProxy([1, 2, 3])

        expect(proxy.some((x) => x > 2)).toBe(true)
        expect(proxy.some((x) => x > 10)).toBe(false)
      })

      it('should support every()', () => {
        const proxy = createArrayProxy([2, 4, 6])

        expect(proxy.every((x) => x % 2 === 0)).toBe(true)
        expect(proxy.every((x) => x < 5)).toBe(false)
      })
    })

    describe('nested arrays', () => {
      it('should handle arrays of objects', () => {
        const ymap = doc.getMap('wrapper2')
        const arr = new Y.Array<unknown>()
        ymap.set('items', arr)
        const proxy = createYMapProxy<{ items: { name: string }[] }>(
          ymap,
          config,
        )

        proxy.items.push({ name: 'Alice' }, { name: 'Bob' })

        expect(proxy.items.length).toBe(2)
        expect(proxy.items[0]!.name).toBe('Alice')
        expect(proxy.items[1]!.name).toBe('Bob')
      })

      it('should allow modifying nested objects in array', () => {
        const ymap = doc.getMap('wrapper3')
        const arr = new Y.Array<unknown>()
        ymap.set('items', arr)
        const proxy = createYMapProxy<{ items: { count: number }[] }>(
          ymap,
          config,
        )

        proxy.items.push({ count: 0 })
        proxy.items[0]!.count = 10

        expect(proxy.items[0]!.count).toBe(10)
      })
    })

    describe('deeply nested arrays within objects', () => {
      // Test case for: { xyz: [{ qux: ["abc"] }, { qux: ["sa", "s"] }] }
      type NestedStructure = {
        bar: string
        baz: number
        xyz: { qux: string[] }[]
      }

      it('should set, read, and serialize nested structures', () => {
        const ymap = doc.getMap('deepNested1')
        const proxy = createYMapProxy<NestedStructure>(ymap, config)

        const data: NestedStructure = {
          bar: 'Test',
          baz: 12222,
          xyz: [{ qux: ['abc'] }, { qux: ['sa', 's'] }],
        }

        proxy.bar = data.bar
        proxy.baz = data.baz
        proxy.xyz = data.xyz

        // Verify reading
        expect(proxy.xyz[0]!.qux[0]).toBe('abc')
        expect(proxy.xyz[1]!.qux[1]).toBe('s')

        // Verify JSON serialization
        expect(JSON.parse(JSON.stringify(proxy))).toEqual(data)
      })

      it('should read from manually built Yjs structure', () => {
        const ymap = doc.getMap('deepNested2')

        // Build the structure manually with Y types
        const innerArr1 = Y.Array.from(['abc'])
        const innerMap1 = new Y.Map<unknown>([['qux', innerArr1]])
        const innerArr2 = Y.Array.from(['sa', 's'])
        const innerMap2 = new Y.Map<unknown>([['qux', innerArr2]])
        const outerArr = Y.Array.from([innerMap1, innerMap2])

        ymap.set('xyz', outerArr)
        ymap.set('bar', 'Test')
        ymap.set('baz', 12222)

        const proxy = createYMapProxy<NestedStructure>(ymap, config)

        expect(proxy.xyz[0]!.qux[0]).toBe('abc')
        expect(proxy.xyz[1]!.qux[0]).toBe('sa')
      })

      it('should modify nested arrays (push, set index, replace, splice)', () => {
        const ymap = doc.getMap('deepNested3')
        const proxy = createYMapProxy<NestedStructure>(ymap, config)

        proxy.xyz = [{ qux: ['a', 'b', 'c'] }]

        // Push
        proxy.xyz[0]!.qux.push('d')
        expect(proxy.xyz[0]!.qux[3]).toBe('d')

        // Set index
        proxy.xyz[0]!.qux[1] = 'modified'
        expect(proxy.xyz[0]!.qux[1]).toBe('modified')

        // Replace entire nested array
        proxy.xyz[0]!.qux = ['new1', 'new2']
        expect((proxy.xyz[0]!.qux as YArrayProxy<string>).toJSON()).toEqual([
          'new1',
          'new2',
        ])

        // Splice
        proxy.xyz[0]!.qux.splice(1, 0, 'inserted')
        expect((proxy.xyz[0]!.qux as YArrayProxy<string>).toJSON()).toEqual([
          'new1',
          'inserted',
          'new2',
        ])
      })

      it('should handle triple nesting: array > object > array > object > array', () => {
        type TripleNested = {
          level1: { level2: { level3: string[] }[] }[]
        }

        const ymap = doc.getMap('tripleNested')
        const proxy = createYMapProxy<TripleNested>(ymap, config)

        proxy.level1 = [
          { level2: [{ level3: ['a', 'b'] }, { level3: ['c'] }] },
          { level2: [{ level3: ['d', 'e', 'f'] }] },
        ]

        expect(proxy.level1[0]!.level2[0]!.level3[0]).toBe('a')
        expect(proxy.level1[1]!.level2[0]!.level3.length).toBe(3)

        // Modify deeply nested
        proxy.level1[0]!.level2[0]!.level3.push('new')
        expect(proxy.level1[0]!.level2[0]!.level3[2]).toBe('new')
      })

      it('should overwrite objects containing arrays', () => {
        const ymap = doc.getMap('overwriteObj')
        const proxy = createYMapProxy<NestedStructure>(ymap, config)

        proxy.xyz = [{ qux: ['a'] }, { qux: ['b'] }, { qux: ['c'] }]

        // Overwrite at index
        proxy.xyz[1] = { qux: ['new1', 'new2'] }

        expect(proxy.xyz[0]!.qux[0]).toBe('a')
        expect((proxy.xyz[1].qux as YArrayProxy<string>).toJSON()).toEqual([
          'new1',
          'new2',
        ])
        expect(proxy.xyz[2]!.qux[0]).toBe('c')
      })

      it('should handle replacement after reading (proxy caching)', () => {
        const ymap = doc.getMap('readThenReplace')
        const proxy = createYMapProxy<NestedStructure>(ymap, config)

        proxy.xyz = [{ qux: ['original'] }]

        // Read first (creates cached proxies)
        expect(proxy.xyz[0]!.qux[0]).toBe('original')

        // Replace parent object
        proxy.xyz[0] = { qux: ['replaced'] }

        expect(proxy.xyz[0].qux[0]).toBe('replaced')
      })

      it('should handle proxy-to-proxy assignment', () => {
        const ymap = doc.getMap('proxyToProxy')
        const proxy = createYMapProxy<NestedStructure>(ymap, config)

        proxy.bar = 'Test'
        proxy.baz = 100
        proxy.xyz = [{ qux: ['a', 'b'] }]

        // Read value (returns proxy) and set it back
        const xyzValue = proxy.xyz
        proxy.xyz = xyzValue as typeof proxy.xyz

        expect(proxy.xyz[0]!.qux[0]).toBe('a')
      })

      it('should handle read-modify-write pattern (RJSF style)', () => {
        const ymap = doc.getMap('readModifyWrite')
        const proxy = createYMapProxy<NestedStructure>(ymap, config)

        proxy.bar = 'Initial'
        proxy.baz = 1
        proxy.xyz = [{ qux: ['original'] }]

        // Read, modify, write back (simulating form state management)
        const modifiedFormData = {
          bar: `${proxy.bar} Modified`,
          baz: proxy.baz + 1,
          xyz: [...proxy.xyz, { qux: ['new item'] }],
        }

        for (const key of Object.keys(modifiedFormData)) {
          proxy[key as keyof NestedStructure] = modifiedFormData[
            key as keyof typeof modifiedFormData
          ] as never
        }

        expect(proxy.bar).toBe('Initial Modified')
        expect(proxy.baz).toBe(2)
        expect(proxy.xyz.length).toBe(2)
        expect(proxy.xyz[1]!.qux[0]).toBe('new item')
      })
    })

    describe('observeDeep on nested array items (stats schema pattern)', () => {
      // This tests the pattern used in statsSchema:
      // { stats: [{ value: string, label: string }] }
      // Issue: editing stats[0].value doesn't trigger re-render

      type StatsLike = {
        stats: { value: string; label: string }[]
      }

      it('should trigger observeDeep when modifying nested object property in array', () => {
        const ymap = doc.getMap('statsTest')
        const proxy = createYMapProxy<StatsLike>(ymap, config)

        // Initialize with stats array
        proxy.stats = [
          { value: '10K+', label: 'Users' },
          { value: '99.9%', label: 'Uptime' },
        ]

        // Track observeDeep events
        const events: Y.YMapEvent<unknown>[] = []
        ymap.observeDeep((evts) => {
          events.push(...(evts as Y.YMapEvent<unknown>[]))
        })

        // Modify nested property: stats[0].value
        proxy.stats[0]!.value = '20K+'

        // Verify the change was made
        expect(proxy.stats[0]!.value).toBe('20K+')

        // Verify observeDeep was triggered
        expect(events.length).toBeGreaterThan(0)
      })

      it('should trigger observeDeep when observing from document values level (real structure)', () => {
        // This mimics the actual document structure:
        // values (Y.Map) <- observed here
        //   └── nodeId (Y.Map)
        //         └── props (Y.Map) <- proxy wraps this
        //               └── stats (Y.Array)
        //                     └── 0 (Y.Map)
        //                           └── value (string)

        const values = doc.getMap<Y.Map<unknown>>('values')
        const nodeId = 'test-node-123'

        // Create node structure
        const propsMap = new Y.Map<unknown>()
        const nodeMap = new Y.Map<unknown>([
          ['type', 'Stats'],
          ['props', propsMap],
        ])
        values.set(nodeId, nodeMap)

        // Create proxy for the props map (as document.getNode does)
        const proxy = createYMapProxy<StatsLike>(propsMap, config)

        // Initialize with stats array
        proxy.stats = [
          { value: '10K+', label: 'Users' },
          { value: '99.9%', label: 'Uptime' },
        ]

        // Track observeDeep events on the VALUES map (as Ytree does)
        const eventPaths: (string | number)[][] = []
        values.observeDeep((evts) => {
          for (const evt of evts) {
            eventPaths.push(evt.path.slice())
          }
        })

        // Modify nested property: stats[0].value
        proxy.stats[0]!.value = '20K+'

        // Verify the change was made
        expect(proxy.stats[0]!.value).toBe('20K+')

        // Verify observeDeep was triggered
        expect(eventPaths.length).toBeGreaterThan(0)

        // Verify the path starts with the nodeId so Ytree can extract it
        const hasPathWithNodeId = eventPaths.some(
          (path) => path.length > 0 && path[0] === nodeId,
        )
        expect(hasPathWithNodeId).toBe(true)
      })

      it('should trigger observeDeep when modifying any nested property', () => {
        const ymap = doc.getMap('statsTest2')
        const proxy = createYMapProxy<StatsLike>(ymap, config)

        proxy.stats = [{ value: 'initial', label: 'test' }]

        const changes: string[] = []
        ymap.observeDeep(() => {
          changes.push('changed')
        })

        // Test different modification patterns
        proxy.stats[0]!.value = 'new value'
        expect(changes.length).toBe(1)

        proxy.stats[0]!.label = 'new label'
        expect(changes.length).toBe(2)
      })

      it('should allow reading modified value immediately after set', () => {
        const ymap = doc.getMap('statsTest3')
        const proxy = createYMapProxy<StatsLike>(ymap, config)

        proxy.stats = [{ value: 'original', label: 'test' }]

        // This pattern simulates what happens when a form field changes
        const statItem = proxy.stats[0]!
        statItem.value = 'modified'

        // Should be able to read back the modified value
        expect(statItem.value).toBe('modified')
        expect(proxy.stats[0]!.value).toBe('modified')
      })

      it('should handle multiple rapid updates to same nested property', () => {
        const ymap = doc.getMap('statsTest4')
        const proxy = createYMapProxy<StatsLike>(ymap, config)

        proxy.stats = [{ value: '0', label: 'counter' }]

        const events: unknown[] = []
        ymap.observeDeep((evts) => {
          events.push(evts)
        })

        // Simulate rapid typing
        proxy.stats[0]!.value = '1'
        proxy.stats[0]!.value = '12'
        proxy.stats[0]!.value = '123'

        expect(proxy.stats[0]!.value).toBe('123')
        expect(events.length).toBe(3)
      })
    })

    describe('serialization', () => {
      it('should support toJSON()', () => {
        const proxy = createArrayProxy([1, 2, 3])

        expect(proxy.toJSON()).toEqual([1, 2, 3])
      })

      it('should return correct Symbol.toStringTag', () => {
        const proxy = createArrayProxy<number>([])

        expect(Object.prototype.toString.call(proxy)).toBe(
          '[object YArrayProxy]',
        )
      })

      it('should report toJSON exists via "in" operator', () => {
        const proxy = createArrayProxy<number>([])

        expect('toJSON' in proxy).toBe(true)
      })

      it('should report Symbol.toStringTag exists via "in" operator', () => {
        const proxy = createArrayProxy<number>([])

        expect(Symbol.toStringTag in proxy).toBe(true)
      })

      it('should report Symbol.iterator exists via "in" operator', () => {
        const proxy = createArrayProxy<number>([])

        expect(Symbol.iterator in proxy).toBe(true)
      })
    })

    describe('has trap', () => {
      it('should return true for valid indices and false for out-of-bounds', () => {
        const proxy = createArrayProxy([1, 2, 3])

        expect(0 in proxy).toBe(true)
        expect(2 in proxy).toBe(true)
        expect(3 in proxy).toBe(false)
        expect(10 in proxy).toBe(false)
        expect('length' in proxy).toBe(true)
      })

      it('should return true for array methods', () => {
        const proxy = createArrayProxy<number>([])

        expect('push' in proxy).toBe(true)
        expect('map' in proxy).toBe(true)
      })
    })

    describe('sparse arrays and length manipulation', () => {
      it('should fill gaps with nulls when setting beyond length', () => {
        const proxy = createArrayProxy<string | null>(['a'])

        proxy[3] = 'd'

        expect(proxy.length).toBe(4)
        expect(proxy[0]).toBe('a')
        expect(proxy[1]).toBeNull()
        expect(proxy[2]).toBeNull()
        expect(proxy[3]).toBe('d')
      })

      it('should truncate array when setting length to smaller value', () => {
        const proxy = createArrayProxy([1, 2, 3, 4, 5])

        proxy.length = 2

        expect(proxy.length).toBe(2)
        expect(proxy.toJSON()).toEqual([1, 2])
      })

      it('should support Object.keys() on array proxy', () => {
        const proxy = createArrayProxy(['a', 'b', 'c'])

        const keys = Object.keys(proxy)

        expect(keys).toEqual(['0', '1', '2'])
      })

      it('should support Object.getOwnPropertyDescriptor for indices and length', () => {
        const proxy = createArrayProxy(['a', 'b'])

        const lengthDesc = Object.getOwnPropertyDescriptor(proxy, 'length')
        expect(lengthDesc?.value).toBe(2)
        expect(lengthDesc?.enumerable).toBe(false)

        const indexDesc = Object.getOwnPropertyDescriptor(proxy, '0')
        expect(indexDesc?.value).toBe('a')
        expect(indexDesc?.enumerable).toBe(true)

        const missingDesc = Object.getOwnPropertyDescriptor(proxy, '10')
        expect(missingDesc).toBeUndefined()
      })
    })
  })

  describe('RichText', () => {
    it('should wrap Y.XmlFragment', () => {
      // XmlFragment is okay to create standalone - it's only an issue
      // when you try to read/write content before integration
      const fragment = new Y.XmlFragment()
      const richText = new RichText(fragment)

      expect(richText.fragment).toBe(fragment)
    })

    it('should detect RichText with isRichText()', () => {
      const fragment = new Y.XmlFragment()
      const richText = new RichText(fragment)

      expect(isRichText(richText)).toBe(true)
      expect(isRichText({})).toBe(false)
      expect(isRichText(null)).toBe(false)
      expect(isRichText('string')).toBe(false)
    })

    it('should convert XmlFragment to RichText when reading from Y.Map', () => {
      const ymap = doc.getMap('test')
      const fragment = new Y.XmlFragment()
      ymap.set('content', fragment)

      const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

      expect(isRichText(proxy.content)).toBe(true)
    })

    it('should convert RichText back to XmlFragment when writing to Y.Map', () => {
      const ymap = doc.getMap('test')
      const fragment = new Y.XmlFragment()
      const richText = new RichText(fragment)
      const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

      proxy.content = richText

      expect(ymap.get('content')).toBe(fragment)
    })

    it('should report isEmpty correctly', () => {
      // Integrate the fragment first to avoid warning when checking isEmpty
      const ymap = doc.getMap('test')
      const emptyFragment = new Y.XmlFragment()
      ymap.set('content', emptyFragment)

      const emptyRichText = new RichText(emptyFragment)

      expect(emptyRichText.isEmpty).toBe(true)
    })

    it('should use custom renderer in toReactNode()', () => {
      const ymap = doc.getMap('test')
      const fragment = new Y.XmlFragment()
      ymap.set('content', fragment)

      const mockRenderer = (f: Y.XmlFragment) => `rendered: ${f.toString()}`
      const richText = new RichText(fragment, mockRenderer)

      expect(richText.toReactNode()).toBe('rendered: ')
    })

    it('should fall back to toString() when no renderer provided', () => {
      const ymap = doc.getMap('test')
      const fragment = new Y.XmlFragment()
      ymap.set('content', fragment)

      const richText = new RichText(fragment)

      expect(richText.toReactNode()).toBe('')
    })

    it('should cache RichText instances', () => {
      const ymap = doc.getMap('test')
      const fragment = new Y.XmlFragment()
      ymap.set('content', fragment)

      const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

      const rt1 = proxy.content
      const rt2 = proxy.content

      expect(rt1).toBe(rt2)
    })

    it('should serialize XmlFragment as placeholder in toJSON for performance', () => {
      const ymap = doc.getMap('test')
      const fragment = new Y.XmlFragment()
      // Integrate fragment first
      ymap.set('content', fragment)

      // Add some content to the fragment
      const textElement = new Y.XmlText('Hello world, this is some text')
      fragment.insert(0, [textElement])

      const proxy = createYMapProxy<{ content: RichText; title: string }>(
        ymap,
        config,
      )
      ymap.set('title', 'Test Title')

      // toJSON should use placeholder instead of serializing the full XmlFragment
      const json = proxy.toJSON()
      expect(isRichTextPlaceholder(json.content)).toBe(true)
      expect(getPlaceholderRef(json.content)).toBeTypeOf('string')
      expect(json.title).toBe('Test Title')
    })

    it('should serialize nested XmlFragments as placeholders in arrays', () => {
      const ymap = doc.getMap('test')
      const arrayYjs = new Y.Array<Y.Map<unknown>>()
      ymap.set('items', arrayYjs)

      // Create two items with XmlFragments
      const item0 = new Y.Map<unknown>()
      const fragment0 = new Y.XmlFragment()
      fragment0.insert(0, [new Y.XmlText('Item 0 content')])
      item0.set('title', fragment0)
      item0.set('id', '0')

      const item1 = new Y.Map<unknown>()
      const fragment1 = new Y.XmlFragment()
      fragment1.insert(0, [new Y.XmlText('Item 1 content')])
      item1.set('title', fragment1)
      item1.set('id', '1')

      arrayYjs.push([item0, item1])

      const proxy = createYMapProxy<{
        items: Array<{ title: RichText; id: string }>
      }>(ymap, config)

      const json = proxy.toJSON()
      expect(isRichTextPlaceholder(json.items[0]!.title)).toBe(true)
      expect(getPlaceholderRef(json.items[0]!.title)).toBeTypeOf('string')
      expect(json.items[0]!.id).toBe('0')
      expect(isRichTextPlaceholder(json.items[1]!.title)).toBe(true)
      expect(getPlaceholderRef(json.items[1]!.title)).toBeTypeOf('string')
      expect(json.items[1]!.id).toBe('1')
      // Different fragments get different refs
      expect(getPlaceholderRef(json.items[0]!.title)).not.toBe(
        getPlaceholderRef(json.items[1]!.title),
      )
    })

    it('should convert ProseMirror JSONContent to XmlFragment when setting', () => {
      const ymap = doc.getMap('prosemirror-convert')

      const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

      // Set ProseMirror JSONContent - should be converted to XmlFragment
      proxy.content = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Hello from ProseMirror' }],
          },
        ],
      } as unknown as RichText

      // Should be stored as XmlFragment
      const stored = ymap.get('content')
      expect(stored).toBeInstanceOf(Y.XmlFragment)

      // Reading it back should return a RichText wrapper
      expect(isRichText(proxy.content)).toBe(true)

      // Content should be preserved
      expect(proxy.content.toString()).toContain('Hello from ProseMirror')
    })

    it('should convert ProseMirror JSONContent without producing warnings', () => {
      // This test verifies that converting ProseMirror JSON to XmlFragment
      // does not produce "Invalid access: Add Yjs type to a document before reading data"
      // warning. This happens when the fragment is populated before integration.
      const ymap = doc.getMap('prosemirror-no-warning')

      const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

      // Capture console.warn to detect Yjs warnings
      const originalWarn = console.warn
      const warnings: string[] = []
      console.warn = (...args: unknown[]) => {
        warnings.push(args.map(String).join(' '))
      }

      try {
        // Set ProseMirror JSONContent - should convert without warnings
        proxy.content = {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Test content' }],
            },
          ],
        } as unknown as RichText

        // Verify no warnings were emitted
        const yjsWarnings = warnings.filter((w) =>
          w.includes('Add Yjs type to a document before reading data'),
        )
        expect(yjsWarnings).toEqual([])

        // Verify content was stored correctly
        const stored = ymap.get('content')
        expect(stored).toBeInstanceOf(Y.XmlFragment)
        expect(isRichText(proxy.content)).toBe(true)
        expect(proxy.content.toString()).toContain('Test content')
      } finally {
        console.warn = originalWarn
      }
    })

    it('should convert nested ProseMirror JSONContent in arrays without warnings', () => {
      // Test nested richtext fields in arrays (e.g., features[0].title)
      const ymap = doc.getMap('prosemirror-nested-array')

      const proxy = createYMapProxy<{
        features: { title: RichText; description: string }[]
      }>(ymap, config)

      // Capture console.warn
      const originalWarn = console.warn
      const warnings: string[] = []
      console.warn = (...args: unknown[]) => {
        warnings.push(args.map(String).join(' '))
      }

      try {
        // Set array with ProseMirror JSON in title fields
        proxy.features = [
          {
            title: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Feature 1' }],
                },
              ],
            } as unknown as RichText,
            description: 'First feature',
          },
          {
            title: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Feature 2' }],
                },
              ],
            } as unknown as RichText,
            description: 'Second feature',
          },
        ]

        // Verify no Yjs warnings
        const yjsWarnings = warnings.filter((w) =>
          w.includes('Add Yjs type to a document before reading data'),
        )
        expect(yjsWarnings).toEqual([])

        // Verify content was stored correctly
        expect(proxy.features.length).toBe(2)
        expect(isRichText(proxy.features[0]!.title)).toBe(true)
        expect(proxy.features[0]!.title.toString()).toContain('Feature 1')
        expect(proxy.features[1]!.title.toString()).toContain('Feature 2')
      } finally {
        console.warn = originalWarn
      }
    })

    it('should NOT overwrite XmlFragment when assigning placeholder', () => {
      const ymap = doc.getMap('richtext-protect-placeholder')
      const fragment = new Y.XmlFragment()
      ymap.set('content', fragment)

      const proxy = createYMapProxy<{
        content: RichText | typeof RICH_TEXT_PLACEHOLDER
      }>(ymap, config)

      // Assign placeholder (from proxy.toJSON())
      proxy.content = RICH_TEXT_PLACEHOLDER

      // Fragment should be preserved
      expect(ymap.get('content')).toBe(fragment)
      expect(ymap.get('content')).toBeInstanceOf(Y.XmlFragment)
    })

    it('should NOT overwrite XmlFragment when assigning an object', () => {
      const ymap = doc.getMap('richtext-protect-object')
      const fragment = new Y.XmlFragment()
      ymap.set('content', fragment)

      const proxy = createYMapProxy<{ content: RichText | object }>(
        ymap,
        config,
      )

      // Try to overwrite with an object (simulates JSON form data)
      proxy.content = { type: 'doc', content: [] }

      // Fragment should be preserved
      expect(ymap.get('content')).toBe(fragment)
      expect(ymap.get('content')).toBeInstanceOf(Y.XmlFragment)
    })

    it('should allow overwriting XmlFragment when assigning RichText', () => {
      const ymap = doc.getMap('richtext-allow-richtext')
      const originalFragment = new Y.XmlFragment()
      ymap.set('content', originalFragment)

      const proxy = createYMapProxy<{ content: RichText }>(ymap, config)

      // Assign a new RichText instance
      const newFragment = new Y.XmlFragment()
      proxy.content = new RichText(newFragment)

      // Should use the new fragment
      expect(ymap.get('content')).toBe(newFragment)
    })

    it('should preserve XmlFragment in batch form data assignment', () => {
      const ymap = doc.getMap('richtext-batch')
      const fragment = new Y.XmlFragment()
      ymap.set('content', fragment)
      ymap.set('title', 'Original Title')
      ymap.set('count', 0)

      // Use a looser type to simulate how FormTest assigns form data
      const proxy = createYMapProxy<Record<string, unknown>>(ymap, config)

      // Simulate form data batch assignment (like FormTest does)
      proxy['content'] = RICH_TEXT_PLACEHOLDER // Placeholder should preserve fragment
      proxy['title'] = 'New Title'
      proxy['count'] = 42

      // XmlFragment should be preserved
      expect(ymap.get('content')).toBe(fragment)
      expect(ymap.get('content')).toBeInstanceOf(Y.XmlFragment)

      // Other fields should be updated
      expect(ymap.get('title')).toBe('New Title')
      expect(ymap.get('count')).toBe(42)
    })

    it('should preserve XmlFragment when updating array item with object', () => {
      // This tests the pattern used in JSON Form when updating array items
      // that contain richtext fields - e.g., features[0].title where title is richtext
      const ymap = doc.getMap('array-richtext-preserve')
      const arr = new Y.Array<Y.Map<unknown>>()
      ymap.set('items', arr)

      // Create an item with an XmlFragment for richtext
      const itemMap = new Y.Map<unknown>()
      const fragment = new Y.XmlFragment()
      itemMap.set('title', fragment)
      itemMap.set('description', 'Some description')
      arr.push([itemMap])

      const proxy = createYMapProxy<{
        items: {
          title: RichText | typeof RICH_TEXT_PLACEHOLDER
          description: string
        }[]
      }>(ymap, config)

      // Simulate JSON form updating the item (sends placeholder for richtext)
      proxy.items[0] = {
        title: RICH_TEXT_PLACEHOLDER, // Placeholder preserves fragment
        description: 'Updated description',
      }

      // XmlFragment should be preserved
      const updatedItem = arr.get(0) as Y.Map<unknown>
      expect(updatedItem.get('title')).toBe(fragment)
      expect(updatedItem.get('title')).toBeInstanceOf(Y.XmlFragment)

      // Other fields should be updated
      expect(updatedItem.get('description')).toBe('Updated description')
    })

    it('should preserve nested XmlFragments when updating deep in array', () => {
      // Simulates features[0] = { icon: "...", title: (richtext), description: "..." }
      const ymap = doc.getMap('nested-array-richtext')
      const arr = new Y.Array<unknown>()
      ymap.set('features', arr)

      // Create feature item with richtext title
      const featureMap = new Y.Map<unknown>()
      const titleFragment = new Y.XmlFragment()
      featureMap.set('icon', 'star')
      featureMap.set('title', titleFragment)
      featureMap.set('description', 'Original description')
      arr.push([featureMap])

      const proxy = createYMapProxy<{
        features: {
          icon: string
          title: RichText | typeof RICH_TEXT_PLACEHOLDER
          description: string
        }[]
      }>(ymap, config)

      // Verify initial state
      expect(proxy.features[0]!.icon).toBe('star')

      // Update via JSON (simulating form change with placeholder)
      proxy.features[0] = {
        icon: 'heart', // Update this
        title: RICH_TEXT_PLACEHOLDER, // Placeholder preserves fragment
        description: 'Updated description', // Update this
      }

      // Verify XmlFragment preserved
      const updatedFeature = arr.get(0) as Y.Map<unknown>
      expect(updatedFeature.get('title')).toBe(titleFragment)
      expect(updatedFeature.get('title')).toBeInstanceOf(Y.XmlFragment)

      // Verify other fields updated
      expect(updatedFeature.get('icon')).toBe('heart')
      expect(updatedFeature.get('description')).toBe('Updated description')

      // Verify via proxy
      expect(isRichText(proxy.features[0].title)).toBe(true)
      expect(proxy.features[0].icon).toBe('heart')
    })

    it('should preserve XmlFragments when items are updated in form', () => {
      // When items are updated, form sends placeholder for richtext fields
      const ymap = doc.getMap('reorder-richtext')
      const arr = new Y.Array<unknown>()
      ymap.set('items', arr)

      // Create two items with XmlFragments
      const item0 = new Y.Map<unknown>()
      const fragment0 = new Y.XmlFragment()
      item0.set('name', 'First')
      item0.set('content', fragment0)
      arr.push([item0])

      const item1 = new Y.Map<unknown>()
      const fragment1 = new Y.XmlFragment()
      item1.set('name', 'Second')
      item1.set('content', fragment1)
      arr.push([item1])

      const proxy = createYMapProxy<{
        items: {
          name: string
          content: RichText | typeof RICH_TEXT_PLACEHOLDER
        }[]
      }>(ymap, config)

      // Update each item individually (simulating incremental form updates)
      proxy.items[0] = {
        name: 'First Updated',
        content: RICH_TEXT_PLACEHOLDER,
      }
      proxy.items[1] = {
        name: 'Second Updated',
        content: RICH_TEXT_PLACEHOLDER,
      }

      // Both fragments should be preserved
      const updatedItem0 = arr.get(0) as Y.Map<unknown>
      const updatedItem1 = arr.get(1) as Y.Map<unknown>

      expect(updatedItem0.get('content')).toBe(fragment0)
      expect(updatedItem1.get('content')).toBe(fragment1)
      expect(updatedItem0.get('name')).toBe('First Updated')
      expect(updatedItem1.get('name')).toBe('Second Updated')
    })

    it('should update XmlFragment content when reordered with actual ProseMirror JSON', () => {
      const ymap = doc.getMap('reorder-richtext-detect')
      const arr = new Y.Array<unknown>()
      ymap.set('items', arr)

      // Create two items with XmlFragments containing distinct content
      const item0 = new Y.Map<unknown>()
      const fragment0 = new Y.XmlFragment()
      item0.set('name', 'First')
      item0.set('content', fragment0)
      arr.push([item0])

      const item1 = new Y.Map<unknown>()
      const fragment1 = new Y.XmlFragment()
      item1.set('name', 'Second')
      item1.set('content', fragment1)
      arr.push([item1])

      // Populate fragments with content
      prosemirrorJSONToYXmlFragment(
        pmSchema,
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Hello' }],
            },
          ],
        },
        fragment0,
      )
      prosemirrorJSONToYXmlFragment(
        pmSchema,
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'World' }],
            },
          ],
        },
        fragment1,
      )

      const proxy = createYMapProxy<{
        items: { name: string; content: RichText | Record<string, unknown> }[]
      }>(ymap, config)

      // Simulate reorderWithFragments: serialize + reorder + write back
      // This sends actual ProseMirror JSON content, so fragments get updated
      proxy.items = [
        {
          name: 'Second',
          content: {
            type: 'doc',
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'World' }] },
            ],
          },
        },
        {
          name: 'First',
          content: {
            type: 'doc',
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
            ],
          },
        },
      ]

      // Verify non-fragment data moved
      const updated0 = arr.get(0) as Y.Map<unknown>
      const updated1 = arr.get(1) as Y.Map<unknown>
      expect(updated0.get('name')).toBe('Second')
      expect(updated1.get('name')).toBe('First')

      // Fragments are same objects but content was updated
      expect(updated0.get('content')).toBe(fragment0)
      expect(updated1.get('content')).toBe(fragment1)
      const node0 = yXmlFragmentToProseMirrorRootNode(fragment0, pmSchema)
      expect(node0.textContent).toBe('World')
      const node1 = yXmlFragmentToProseMirrorRootNode(fragment1, pmSchema)
      expect(node1.textContent).toBe('Hello')
    })

    it('should reorder XmlFragment content via placeholder ref IDs', () => {
      const ymap = doc.getMap('reorder-via-refs')
      const arr = new Y.Array<unknown>()
      ymap.set('items', arr)

      const item0 = new Y.Map<unknown>()
      const fragment0 = new Y.XmlFragment()
      item0.set('name', 'First')
      item0.set('content', fragment0)
      arr.push([item0])

      const item1 = new Y.Map<unknown>()
      const fragment1 = new Y.XmlFragment()
      item1.set('name', 'Second')
      item1.set('content', fragment1)
      arr.push([item1])

      prosemirrorJSONToYXmlFragment(
        pmSchema,
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Hello' }],
            },
          ],
        },
        fragment0,
      )
      prosemirrorJSONToYXmlFragment(
        pmSchema,
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'World' }],
            },
          ],
        },
        fragment1,
      )

      const proxy = createYMapProxy<{
        items: { name: string; content: RichText }[]
      }>(ymap, config)

      // Serialize to JSON — placeholders carry stable ref IDs
      const json = proxy.toJSON()
      const ref0 = getPlaceholderRef(json.items[0]!.content)
      const ref1 = getPlaceholderRef(json.items[1]!.content)
      expect(ref0).toBeTypeOf('string')
      expect(ref1).toBeTypeOf('string')
      expect(ref0).not.toBe(ref1)

      // Swap items and write back — refs tell the merge which fragment to clone from
      const reordered = [json.items[1], json.items[0]]
      proxy.items = reordered as { name: string; content: RichText }[]

      const updated0 = arr.get(0) as Y.Map<unknown>
      const updated1 = arr.get(1) as Y.Map<unknown>
      expect(updated0.get('name')).toBe('Second')
      expect(updated1.get('name')).toBe('First')

      // Fragment objects are preserved but content is swapped via refs
      expect(updated0.get('content')).toBe(fragment0)
      expect(updated1.get('content')).toBe(fragment1)
      const node0 = yXmlFragmentToProseMirrorRootNode(fragment0, pmSchema)
      expect(node0.textContent).toBe('World')
      const node1 = yXmlFragmentToProseMirrorRootNode(fragment1, pmSchema)
      expect(node1.textContent).toBe('Hello')
    })

    it('should reorder via refs and add new ProseMirror JSON item in one operation', () => {
      const ymap = doc.getMap('reorder-and-add-new')
      const arr = new Y.Array<unknown>()
      ymap.set('items', arr)

      const item0 = new Y.Map<unknown>()
      const fragment0 = new Y.XmlFragment()
      item0.set('name', 'First')
      item0.set('content', fragment0)
      arr.push([item0])

      const item1 = new Y.Map<unknown>()
      const fragment1 = new Y.XmlFragment()
      item1.set('name', 'Second')
      item1.set('content', fragment1)
      arr.push([item1])

      prosemirrorJSONToYXmlFragment(
        pmSchema,
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Hello' }],
            },
          ],
        },
        fragment0,
      )
      prosemirrorJSONToYXmlFragment(
        pmSchema,
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'World' }],
            },
          ],
        },
        fragment1,
      )

      const proxy = createYMapProxy<{
        items: {
          name: string
          content:
            | RichText
            | typeof RICH_TEXT_PLACEHOLDER
            | { type: string; content: unknown[] }
        }[]
      }>(ymap, config)

      const json = proxy.toJSON()
      const ref0 = getPlaceholderRef(json.items[0]!.content)
      const ref1 = getPlaceholderRef(json.items[1]!.content)
      expect(ref0).toBeTypeOf('string')
      expect(ref1).toBeTypeOf('string')

      // Reorder (swap) + add a brand-new item with ProseMirror JSON content
      proxy.items = [
        json.items[1], // was Second → moves to index 0
        {
          name: 'Brand New',
          content: {
            type: 'doc',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'New Content' }],
              },
            ],
          },
        },
        json.items[0], // was First → moves to index 2
      ] as { name: string; content: RichText }[]

      const updatedArr = ymap.get('items') as Y.Array<unknown>
      expect(updatedArr.length).toBe(3)

      // Index 0: was "Second" — fragment0 should have "World" content (cloned from fragment1's ref)
      const u0 = updatedArr.get(0) as Y.Map<unknown>
      expect(u0.get('name')).toBe('Second')
      const f0 = u0.get('content') as Y.XmlFragment
      expect(f0).toBe(fragment0)
      const n0 = yXmlFragmentToProseMirrorRootNode(f0, pmSchema)
      expect(n0.textContent).toBe('World')

      // Index 1: brand-new item — should have a new XmlFragment with "New Content"
      const u1 = updatedArr.get(1) as Y.Map<unknown>
      expect(u1.get('name')).toBe('Brand New')
      const f1Content = u1.get('content')
      expect(f1Content).toBeInstanceOf(Y.XmlFragment)
      const newNode = yXmlFragmentToProseMirrorRootNode(
        f1Content as Y.XmlFragment,
        pmSchema,
      )
      expect(newNode.textContent).toBe('New Content')

      // Index 2: was "First" — fragment1 should have "Hello" content (cloned from fragment0's ref)
      const u2 = updatedArr.get(2) as Y.Map<unknown>
      expect(u2.get('name')).toBe('First')
      // This is a new item (array grew), so it gets a fresh Y.Map + fragment
      const f2 = u2.get('content') as Y.XmlFragment
      const n2 = yXmlFragmentToProseMirrorRootNode(f2, pmSchema)
      expect(n2.textContent).toBe('Hello')
    })

    it('should duplicate array item via same ref (copy)', () => {
      const ymap = doc.getMap('duplicate-item')
      const arr = new Y.Array<unknown>()
      ymap.set('items', arr)

      const item0 = new Y.Map<unknown>()
      const fragment0 = new Y.XmlFragment()
      item0.set('name', 'Original')
      item0.set('content', fragment0)
      arr.push([item0])

      prosemirrorJSONToYXmlFragment(
        pmSchema,
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Hello' }],
            },
          ],
        },
        fragment0,
      )

      const proxy = createYMapProxy<{
        items: { name: string; content: RichText }[]
      }>(ymap, config)

      const json = proxy.toJSON()
      const ref0 = getPlaceholderRef(json.items[0]!.content)
      expect(ref0).toBeTypeOf('string')

      // Duplicate: same ref appears at both index 0 and index 1
      proxy.items = [json.items[0], { ...json.items[0], name: 'Copy' }] as {
        name: string
        content: RichText
      }[]

      const updatedArr = ymap.get('items') as Y.Array<unknown>
      expect(updatedArr.length).toBe(2)

      const u0 = updatedArr.get(0) as Y.Map<unknown>
      expect(u0.get('name')).toBe('Original')
      const f0 = u0.get('content') as Y.XmlFragment
      expect(f0).toBe(fragment0)
      const n0 = yXmlFragmentToProseMirrorRootNode(f0, pmSchema)
      expect(n0.textContent).toBe('Hello')

      const u1 = updatedArr.get(1) as Y.Map<unknown>
      expect(u1.get('name')).toBe('Copy')
      const f1 = u1.get('content') as Y.XmlFragment
      expect(f1).not.toBe(fragment0)
      const n1 = yXmlFragmentToProseMirrorRootNode(f1, pmSchema)
      expect(n1.textContent).toBe('Hello')
    })

    it('should not clone fragments when array items are updated without reordering', () => {
      const ymap = doc.getMap('no-reorder')
      const arr = new Y.Array<unknown>()
      ymap.set('items', arr)

      const fragments: Y.XmlFragment[] = []
      for (let i = 0; i < 3; i++) {
        const item = new Y.Map<unknown>()
        const fragment = new Y.XmlFragment()
        item.set('name', `Item ${i}`)
        item.set('content', fragment)
        arr.push([item])
        fragments.push(fragment)

        prosemirrorJSONToYXmlFragment(
          pmSchema,
          {
            type: 'doc',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: `Content ${i}` }],
              },
            ],
          },
          fragment,
        )
      }

      const proxy = createYMapProxy<{
        items: { name: string; content: RichText }[]
      }>(ymap, config)

      const fragmentChanges: unknown[][] = []
      for (const fragment of fragments) {
        const events: unknown[] = []
        fragmentChanges.push(events)
        fragment.observeDeep((e) => events.push(...e))
      }

      const json = proxy.toJSON()
      proxy.items = [
        { ...json.items[0], name: 'Updated 0' },
        { ...json.items[1], name: 'Updated 1' },
        { ...json.items[2], name: 'Updated 2' },
      ] as { name: string; content: RichText }[]

      for (let i = 0; i < 3; i++) {
        const item = arr.get(i) as Y.Map<unknown>
        expect(item.get('content')).toBe(fragments[i])
        expect(item.get('name')).toBe(`Updated ${i}`)
        const node = yXmlFragmentToProseMirrorRootNode(fragments[i]!, pmSchema)
        expect(node.textContent).toBe(`Content ${i}`)
      }

      for (let i = 0; i < 3; i++) {
        expect(fragmentChanges[i]).toEqual([])
      }
    })

    it('should create multiple clones from same ref when array grows with duplicates', () => {
      const ymap = doc.getMap('multi-clone')
      const arr = new Y.Array<unknown>()
      ymap.set('items', arr)

      const item0 = new Y.Map<unknown>()
      const fragment0 = new Y.XmlFragment()
      item0.set('name', 'Original')
      item0.set('content', fragment0)
      arr.push([item0])

      prosemirrorJSONToYXmlFragment(
        pmSchema,
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Hello' }],
            },
          ],
        },
        fragment0,
      )

      const proxy = createYMapProxy<{
        items: { name: string; content: RichText }[]
      }>(ymap, config)

      const json = proxy.toJSON()
      const ref0 = getPlaceholderRef(json.items[0]!.content)
      expect(ref0).toBeTypeOf('string')

      proxy.items = [
        json.items[0],
        { ...json.items[0], name: 'Clone A' },
        { ...json.items[0], name: 'Clone B' },
        { ...json.items[0], name: 'Clone C' },
      ] as { name: string; content: RichText }[]

      const updatedArr = ymap.get('items') as Y.Array<unknown>
      expect(updatedArr.length).toBe(4)

      for (let i = 0; i < 4; i++) {
        const item = updatedArr.get(i) as Y.Map<unknown>
        const frag = item.get('content') as Y.XmlFragment
        const node = yXmlFragmentToProseMirrorRootNode(frag, pmSchema)
        expect(node.textContent).toBe('Hello')
      }

      const u0 = updatedArr.get(0) as Y.Map<unknown>
      expect(u0.get('name')).toBe('Original')
      expect(u0.get('content')).toBe(fragment0)

      const names = [1, 2, 3].map((i) =>
        (updatedArr.get(i) as Y.Map<unknown>).get('name'),
      )
      expect(names).toEqual(['Clone A', 'Clone B', 'Clone C'])
    })

    it('should preserve XmlFragments when setting entire array on parent', () => {
      // This tests the JSON Form pattern where the entire array is set
      // e.g., proxy.features = [...jsonArray]
      const ymap = doc.getMap('set-array-richtext')

      // Create initial array with items containing XmlFragments
      const arr = new Y.Array<unknown>()
      ymap.set('features', arr)

      const item0 = new Y.Map<unknown>()
      const fragment0 = new Y.XmlFragment()
      item0.set('icon', 'star')
      item0.set('title', fragment0)
      item0.set('description', 'First description')
      arr.push([item0])

      const item1 = new Y.Map<unknown>()
      const fragment1 = new Y.XmlFragment()
      item1.set('icon', 'heart')
      item1.set('title', fragment1)
      item1.set('description', 'Second description')
      arr.push([item1])

      const proxy = createYMapProxy<{
        features: {
          icon: string
          title: RichText | typeof RICH_TEXT_PLACEHOLDER
          description: string
        }[]
      }>(ymap, config)

      // Set the entire array (simulating what JSON Form does with placeholders)
      proxy.features = [
        {
          icon: 'bolt',
          title: RICH_TEXT_PLACEHOLDER,
          description: 'Updated first',
        },
        {
          icon: 'sparkles',
          title: RICH_TEXT_PLACEHOLDER,
          description: 'Updated second',
        },
      ]

      // Both XmlFragments should be preserved
      const updatedArr = ymap.get('features') as Y.Array<unknown>
      const updatedItem0 = updatedArr.get(0) as Y.Map<unknown>
      const updatedItem1 = updatedArr.get(1) as Y.Map<unknown>

      expect(updatedItem0.get('title')).toBe(fragment0)
      expect(updatedItem1.get('title')).toBe(fragment1)
      expect(updatedItem0.get('icon')).toBe('bolt')
      expect(updatedItem1.get('icon')).toBe('sparkles')
      expect(updatedItem0.get('description')).toBe('Updated first')
      expect(updatedItem1.get('description')).toBe('Updated second')
    })

    it('should preserve XmlFragments when array shrinks (element removed)', () => {
      const ymap = doc.getMap('shrink-array-richtext')
      const arr = new Y.Array<unknown>()
      ymap.set('items', arr)

      // Create three items
      const fragments: Y.XmlFragment[] = []
      for (let i = 0; i < 3; i++) {
        const item = new Y.Map<unknown>()
        const fragment = new Y.XmlFragment()
        fragments.push(fragment)
        item.set('name', `Item ${i}`)
        item.set('content', fragment)
        arr.push([item])
      }

      const proxy = createYMapProxy<{
        items: {
          name: string
          content: RichText | typeof RICH_TEXT_PLACEHOLDER
        }[]
      }>(ymap, config)

      // Remove middle element by setting new array with 2 items
      proxy.items = [
        { name: 'Item 0 Updated', content: RICH_TEXT_PLACEHOLDER },
        { name: 'Item 1 Updated', content: RICH_TEXT_PLACEHOLDER },
      ]

      // Array should have 2 items
      expect(proxy.items.length).toBe(2)

      // First two fragments should be preserved
      const updatedArr = ymap.get('items') as Y.Array<unknown>
      const item0 = updatedArr.get(0) as Y.Map<unknown>
      const item1 = updatedArr.get(1) as Y.Map<unknown>

      expect(item0.get('content')).toBe(fragments[0])
      expect(item1.get('content')).toBe(fragments[1])
      expect(item0.get('name')).toBe('Item 0 Updated')
      expect(item1.get('name')).toBe('Item 1 Updated')
    })

    it('should preserve XmlFragments when array grows (element added)', () => {
      const ymap = doc.getMap('grow-array-richtext')
      const arr = new Y.Array<unknown>()
      ymap.set('items', arr)

      // Create one item with XmlFragment
      const item0 = new Y.Map<unknown>()
      const fragment0 = new Y.XmlFragment()
      item0.set('name', 'Item 0')
      item0.set('content', fragment0)
      arr.push([item0])

      const proxy = createYMapProxy<{
        items: {
          name: string
          content: RichText | typeof RICH_TEXT_PLACEHOLDER | string
        }[]
      }>(ymap, config)

      // Add a new item by setting new array
      proxy.items = [
        { name: 'Item 0 Updated', content: RICH_TEXT_PLACEHOLDER },
        { name: 'New Item', content: 'new content' },
      ]

      // Array should have 2 items
      expect(proxy.items.length).toBe(2)

      // First fragment should be preserved
      const updatedArr = ymap.get('items') as Y.Array<unknown>
      const updatedItem0 = updatedArr.get(0) as Y.Map<unknown>
      expect(updatedItem0.get('content')).toBe(fragment0)
      expect(updatedItem0.get('name')).toBe('Item 0 Updated')

      // New item should have regular values
      const newItem = updatedArr.get(1) as Y.Map<unknown>
      expect(newItem.get('name')).toBe('New Item')
      expect(newItem.get('content')).toBe('new content')
    })

    it('should preserve XmlFragment when reordering mixed-type array items', () => {
      const ymap = doc.getMap('mixed-reorder')
      const arr = new Y.Array<unknown>()
      ymap.set('items', arr)

      const fragment = new Y.XmlFragment()
      arr.push(['plain string'])
      arr.push([fragment])

      prosemirrorJSONToYXmlFragment(
        pmSchema,
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Rich content' }],
            },
          ],
        },
        fragment,
      )

      const proxy = createYMapProxy<{
        items: (string | RichText)[]
      }>(ymap, config)

      const json = proxy.toJSON()
      expect(json.items[0]).toBe('plain string')
      expect(isRichTextPlaceholder(json.items[1])).toBe(true)
      const ref = getPlaceholderRef(json.items[1])
      expect(ref).toBeTypeOf('string')

      proxy.items = [json.items[1], json.items[0]] as (string | RichText)[]

      const updatedArr = ymap.get('items') as Y.Array<unknown>
      expect(updatedArr.length).toBe(2)

      const item0 = updatedArr.get(0)
      expect(item0).toBeInstanceOf(Y.XmlFragment)
      const node0 = yXmlFragmentToProseMirrorRootNode(
        item0 as Y.XmlFragment,
        pmSchema,
      )
      expect(node0.textContent).toBe('Rich content')

      const item1 = updatedArr.get(1)
      expect(item1).toBe('plain string')
    })

    it('should reorder mixed-type objects in array (union with richtext field)', () => {
      const ymap = doc.getMap('mixed-object-reorder')
      const arr = new Y.Array<unknown>()
      ymap.set('items', arr)

      const richtextItem = new Y.Map<unknown>()
      const fragment = new Y.XmlFragment()
      richtextItem.set('kind', 'richtext')
      richtextItem.set('content', fragment)
      arr.push([richtextItem])

      const plainItem = new Y.Map<unknown>()
      plainItem.set('kind', 'plain')
      plainItem.set('value', 'hello')
      arr.push([plainItem])

      prosemirrorJSONToYXmlFragment(
        pmSchema,
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Rich content' }],
            },
          ],
        },
        fragment,
      )

      type Item =
        | { kind: 'richtext'; content: RichText }
        | { kind: 'plain'; value: string }

      const proxy = createYMapProxy<{ items: Item[] }>(ymap, config)

      const json = proxy.toJSON()
      expect(json.items[0]!.kind).toBe('richtext')
      expect(json.items[1]!.kind).toBe('plain')

      proxy.items = [json.items[1], json.items[0]] as Item[]

      const updatedArr = ymap.get('items') as Y.Array<unknown>
      expect(updatedArr.length).toBe(2)

      const u0 = updatedArr.get(0) as Y.Map<unknown>
      expect(u0.get('kind')).toBe('plain')
      expect(u0.get('value')).toBe('hello')
      expect(u0.has('content')).toBe(false)

      const u1 = updatedArr.get(1) as Y.Map<unknown>
      expect(u1.get('kind')).toBe('richtext')
      const f1 = u1.get('content')
      expect(f1).toBeInstanceOf(Y.XmlFragment)
      const node = yXmlFragmentToProseMirrorRootNode(
        f1 as Y.XmlFragment,
        pmSchema,
      )
      expect(node.textContent).toBe('Rich content')
    })

    it('should replace XmlFragment when null is assigned', () => {
      const ymap = doc.getMap('richtext-replace-null')
      const fragment = new Y.XmlFragment()
      ymap.set('content', fragment)

      const proxy = createYMapProxy<{ content: RichText | null }>(ymap, config)

      // Assign null — fragment should be replaced
      proxy.content = null

      expect(ymap.get('content')).toBeNull()
    })

    it('should serialize RichText values to full ProseMirror JSON', () => {
      const ymap = doc.getMap('serialize-richtext')
      const fragment = new Y.XmlFragment()
      ymap.set('content', fragment)

      // Populate fragment with content
      prosemirrorJSONToYXmlFragment(
        pmSchema,
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Test content' }],
            },
          ],
        },
        fragment,
      )

      const proxy = createYMapProxy<{ content: RichText; name: string }>(
        ymap,
        config,
      )
      ymap.set('name', 'Test')

      // Serialize the proxy directly (not toJSON, which returns placeholder)
      const serialized = serializeWithFragments({
        content: proxy.content,
        name: proxy.name,
      }) as Record<string, unknown>

      // Non-richtext fields pass through
      expect(serialized['name']).toBe('Test')

      // RichText is serialized to full ProseMirror JSON
      expect(serialized['content']).toEqual({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Test content' }],
          },
        ],
      })
    })

    it('should serialize nested RichText in arrays', () => {
      const ymap = doc.getMap('serialize-array-richtext')
      const arr = new Y.Array<unknown>()
      ymap.set('items', arr)

      // Create item with richtext
      const item = new Y.Map<unknown>()
      const fragment = new Y.XmlFragment()
      item.set('name', 'Item')
      item.set('content', fragment)
      arr.push([item])

      // Populate fragment
      prosemirrorJSONToYXmlFragment(
        pmSchema,
        {
          type: 'doc',
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
          ],
        },
        fragment,
      )

      const proxy = createYMapProxy<{
        items: { name: string; content: RichText }[]
      }>(ymap, config)

      // Serialize — the RichText should become full JSON
      const serialized = serializeWithFragments(proxy.items[0]) as Record<
        string,
        unknown
      >

      expect(serialized['name']).toBe('Item')
      expect(serialized['content']).toEqual({
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
        ],
      })
    })
  })

  describe('transaction handling', () => {
    it('should wrap mutations in transactions', () => {
      const ymap = doc.getMap('test')
      const proxy = createYMapProxy<{ a: number; b: number }>(ymap, config)

      let transactionCount = 0
      doc.on('afterTransaction', () => {
        transactionCount++
      })

      proxy.a = 1
      proxy.b = 2

      // Each set should be a separate transaction
      expect(transactionCount).toBeGreaterThanOrEqual(2)
    })
  })

  describe('es-toolkit set/get integration', () => {
    // Tests es-toolkit/compat's set & get
    type TextSchemaProps = {
      content: string
      tag: string
      foo: string[]
      blub: {
        bar: string
        baz: number
        xyz: { qux: string[] }[]
      }
    }

    it('should update nested values via set() preserving siblings', () => {
      const ymap = doc.getMap('estoolkit1')
      const proxy = createYMapProxy<TextSchemaProps>(ymap, config)

      proxy.blub = {
        bar: 'Test',
        baz: 12222,
        xyz: [{ qux: ['abc'] }, { qux: ['sa', 's'] }],
      }

      // Update string
      set(proxy, ['blub', 'bar'], 'Updated')
      expect(proxy.blub.bar).toBe('Updated')

      // Update number
      set(proxy, ['blub', 'baz'], 999)
      expect(proxy.blub.baz).toBe(999)

      // Critical: nested arrays must still be intact
      expect(proxy.blub.xyz.length).toBe(2)
      expect(proxy.blub.xyz[0]!.qux[0]).toBe('abc')
      expect(proxy.blub.xyz[1]!.qux[1]).toBe('s')
    })

    it('should handle set() with numeric array indices', () => {
      const ymap = doc.getMap('estoolkit2')
      const proxy = createYMapProxy<TextSchemaProps>(ymap, config)

      proxy.blub = { bar: 'Test', baz: 100, xyz: [{ qux: ['a', 'b', 'c'] }] }

      // Update with string indices
      set(proxy, ['blub', 'xyz', '0', 'qux', '0'], 'modified-string')
      expect(proxy.blub.xyz[0]!.qux[0]).toBe('modified-string')

      // Update with numeric indices
      set(proxy, ['blub', 'xyz', 0, 'qux', 1], 'modified-number')
      expect(proxy.blub.xyz[0]!.qux[1]).toBe('modified-number')

      // Add new element beyond current length
      set(proxy, ['blub', 'xyz', 0, 'qux', 3], 'd')
      expect(proxy.blub.xyz[0]!.qux.length).toBe(4)
    })

    it('should handle sequential updates (typing simulation)', () => {
      const ymap = doc.getMap('estoolkit3')
      const proxy = createYMapProxy<TextSchemaProps>(ymap, config)

      proxy.blub = { bar: '', baz: 0, xyz: [{ qux: ['test'] }] }

      // Simulate typing character by character
      for (const text of ['H', 'He', 'Hel', 'Hello']) {
        set(proxy, ['blub', 'bar'], text)

        // Verify nested arrays preserved after each keystroke
        expect(proxy.blub.xyz[0]!.qux[0]).toBe('test')
        expect(proxy.blub.bar).toBe(text)
      }

      // Verify final state via toJSON
      const final = proxy.toJSON()
      expect(final.blub.bar).toBe('Hello')
      expect(final.blub.xyz).toEqual([{ qux: ['test'] }])
    })

    it('should work with get() and set() together', () => {
      const ymap = doc.getMap('estoolkit4')
      const proxy = createYMapProxy<TextSchemaProps>(ymap, config)

      proxy.blub = { bar: 'Test', baz: 100, xyz: [{ qux: ['abc'] }] }

      // Read via get(), modify, write via set()
      const current = get(proxy, ['blub', 'bar']) as string
      set(proxy, ['blub', 'bar'], `${current}!`)

      expect(proxy.blub.bar).toBe('Test!')
    })
  })

  describe('null and undefined handling', () => {
    it('should handle null values', () => {
      const ymap = doc.getMap('test')
      const proxy = createYMapProxy<{ nullable: string | null }>(ymap, config)

      proxy.nullable = null

      expect(ymap.get('nullable')).toBeNull()
      expect(proxy.nullable).toBeNull()
    })

    it('should handle undefined value setting', () => {
      const ymap = doc.getMap('test')
      const proxy = createYMapProxy<{ optional?: string }>(ymap, config)

      proxy.optional = undefined

      expect(ymap.get('optional')).toBeUndefined()
      expect(proxy.optional).toBeUndefined()
    })

    it('should convert undefined elements in arrays to null', () => {
      const ymap = doc.getMap('testArrayUndefined')
      const proxy = createYMapProxy<{ items: (string | null | undefined)[] }>(
        ymap,
        config,
      )

      proxy.items = ['a', undefined, 'b']

      const arr = ymap.get('items') as Y.Array<unknown>
      expect(arr.length).toBe(3)
      expect(arr.get(0)).toBe('a')
      expect(arr.get(1)).toBeNull()
      expect(arr.get(2)).toBe('b')
    })

    it('should convert undefined to null when pushing to array', () => {
      const ymap = doc.getMap('testArrayPush')
      const arr = new Y.Array<unknown>()
      ymap.set('items', arr)
      const proxy = createYMapProxy<{
        items: YArrayProxy<string | null | undefined>
      }>(ymap, config)

      proxy.items.push('a', undefined as unknown as string, 'b')

      expect(arr.length).toBe(3)
      expect(arr.get(0)).toBe('a')
      expect(arr.get(1)).toBeNull()
      expect(arr.get(2)).toBe('b')
    })
  })

  describe('Fragment ID garbage collection', () => {
    const gc = typeof globalThis.gc === 'function' ? globalThis.gc : undefined

    it.skipIf(!gc)(
      'should clean up idToFragment when fragments go out of scope',
      async () => {
        function createAndRegister() {
          const fragment = new Y.XmlFragment()
          return getFragmentId(fragment)
        }

        const id = createAndRegister()
        expect(idToFragment.has(id)).toBe(true)

        await vi.waitFor(
          () => {
            gc!()
            expect(idToFragment.has(id)).toBe(false)
          },
          { timeout: 5000, interval: 100 },
        )
      },
    )

    it.skipIf(!gc)(
      'should clean up all fragment refs when a document is destroyed',
      async () => {
        function createDocWithFragments() {
          const tempDoc = new Y.Doc()
          const ymap = tempDoc.getMap('test')

          const fragment0 = new Y.XmlFragment()
          const fragment1 = new Y.XmlFragment()
          const item0 = new Y.Map<unknown>()
          item0.set('content', fragment0)
          const item1 = new Y.Map<unknown>()
          item1.set('content', fragment1)
          const arr = new Y.Array<unknown>()
          arr.push([item0, item1])
          ymap.set('items', arr)

          const id0 = getFragmentId(fragment0)
          const id1 = getFragmentId(fragment1)

          tempDoc.destroy()
          return { id0, id1 }
        }

        const { id0, id1 } = createDocWithFragments()
        expect(idToFragment.has(id0)).toBe(true)
        expect(idToFragment.has(id1)).toBe(true)

        await vi.waitFor(
          () => {
            gc!()
            expect(idToFragment.has(id0)).toBe(false)
            expect(idToFragment.has(id1)).toBe(false)
          },
          { timeout: 5000, interval: 100 },
        )
      },
    )
  })
})

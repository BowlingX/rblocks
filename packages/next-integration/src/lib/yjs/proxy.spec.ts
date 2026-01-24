import { get, set } from 'es-toolkit/compat';
import { beforeEach, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  createYMapProxy,
  isRichText,
  type ProxyConfig,
  RichText,
  type YArrayProxy,
} from './proxy';

describe('Yjs Proxy', () => {
  let doc: Y.Doc;
  let config: ProxyConfig;

  beforeEach(() => {
    doc = new Y.Doc();
    config = { doc };
  });

  describe('createYMapProxy', () => {
    describe('basic operations', () => {
      it('should return undefined on unsupported keys', () => {
        const ymap = doc.getMap('myMap');
        ymap.set('name', 'John');
        ymap.set('array', Y.Array.from([1, 2, 3]));

        const proxy = createYMapProxy<{
          name: string;
          array: unknown[];
        }>(ymap, config);

        // @ts-expect-error: unsupported operation, testing that throws
        expect(proxy.array.someKey).toBeUndefined();
      });

      it('should coerce type', () => {
        const ymap = doc.getMap('test');
        ymap.set('name', 'John');
        ymap.set('array', Y.Array.from([1, 2, 3]));

        const proxy = createYMapProxy<{
          name: string;
          array: number[];
        }>(ymap, config);

        expect(`${proxy}`).toBe('[YMapProxy {"name":"John","array":[1,2,3]}]');

        expect(`${proxy.array}`).toBe('1,2,3');

        expect(proxy.array.toString()).toBe('1,2,3');
      });
      it('should get primitive values from Y.Map', () => {
        const ymap = doc.getMap('test');
        ymap.set('name', 'John');
        ymap.set('age', 30);
        ymap.set('active', true);

        const proxy = createYMapProxy<{
          name: string;
          age: number;
          active: boolean;
        }>(ymap, config);

        expect(proxy.name).toBe('John');
        expect(proxy.age).toBe(30);
        expect(proxy.active).toBe(true);
      });

      it('should set primitive values to Y.Map', () => {
        const ymap = doc.getMap('test');
        const proxy = createYMapProxy<{ name: string; count: number }>(
          ymap,
          config,
        );

        proxy.name = 'Alice';
        proxy.count = 42;

        expect(ymap.get('name')).toBe('Alice');
        expect(ymap.get('count')).toBe(42);
      });

      it('should delete properties from Y.Map', () => {
        const ymap = doc.getMap('test');
        ymap.set('toRemove', 'value');
        const proxy = createYMapProxy<{ toRemove?: string }>(ymap, config);

        expect(ymap.has('toRemove')).toBe(true);
        delete proxy.toRemove;
        expect(ymap.has('toRemove')).toBe(false);
      });

      it('should check property existence with "in" operator', () => {
        const ymap = doc.getMap('test');
        ymap.set('exists', 'yes');
        const proxy = createYMapProxy<{ exists?: string; missing?: string }>(
          ymap,
          config,
        );

        expect('exists' in proxy).toBe(true);
        expect('missing' in proxy).toBe(false);
      });

      it('should enumerate keys with Object.keys()', () => {
        const ymap = doc.getMap('test');
        ymap.set('a', 1);
        ymap.set('b', 2);
        ymap.set('c', 3);
        const proxy = createYMapProxy<{ a: number; b: number; c: number }>(
          ymap,
          config,
        );

        const keys = Object.keys(proxy);
        expect(keys).toContain('a');
        expect(keys).toContain('b');
        expect(keys).toContain('c');
        expect(keys).toHaveLength(3);
      });

      it('should return undefined for missing properties', () => {
        const ymap = doc.getMap('test');
        const proxy = createYMapProxy<{ missing?: string }>(ymap, config);

        expect(proxy.missing).toBeUndefined();
      });
    });

    describe('nested objects', () => {
      it('should return proxy for nested Y.Map', () => {
        const ymap = doc.getMap('test');
        // First set the nested map, then populate it (integrated first)
        const nested = new Y.Map<unknown>([['value', 'nested-value']]);
        ymap.set('nested', nested);

        const proxy = createYMapProxy<{ nested: { value: string } }>(
          ymap,
          config,
        );

        expect(proxy.nested.value).toBe('nested-value');
      });

      it('should convert plain objects to Y.Map when setting', () => {
        const ymap = doc.getMap('test');
        const proxy = createYMapProxy<{ nested: { x: number; y: number } }>(
          ymap,
          config,
        );

        proxy.nested = { x: 10, y: 20 };

        const nested = ymap.get('nested') as Y.Map<unknown>;
        expect(nested).toBeInstanceOf(Y.Map);
        expect(nested.get('x')).toBe(10);
        expect(nested.get('y')).toBe(20);
      });

      it('should handle deeply nested objects', () => {
        const ymap = doc.getMap('test');
        const proxy = createYMapProxy<{
          level1: { level2: { level3: { value: string } } };
        }>(ymap, config);

        proxy.level1 = { level2: { level3: { value: 'deep' } } };

        expect(proxy.level1.level2.level3.value).toBe('deep');
      });
    });

    describe('arrays', () => {
      it('should return proxy for nested Y.Array', () => {
        const ymap = doc.getMap('test');
        // Create array with initial values using Y.Array.from()
        const arr = Y.Array.from([1, 2, 3]);
        ymap.set('items', arr);

        const proxy = createYMapProxy<{ items: number[] }>(ymap, config);

        expect(proxy.items[0]).toBe(1);
        expect(proxy.items[1]).toBe(2);
        expect(proxy.items[2]).toBe(3);
        expect(proxy.items.length).toBe(3);
      });

      it('should convert plain arrays to Y.Array when setting', () => {
        const ymap = doc.getMap('test');
        const proxy = createYMapProxy<{ items: string[] }>(ymap, config);

        proxy.items = ['a', 'b', 'c'];

        const arr = ymap.get('items') as Y.Array<unknown>;
        expect(arr).toBeInstanceOf(Y.Array);
        expect(arr.length).toBe(3);
        expect(arr.get(0)).toBe('a');
      });
    });

    describe('caching', () => {
      it('should return the same proxy instance for the same Y.Map', () => {
        const ymap = doc.getMap('test');

        const proxy1 = createYMapProxy(ymap, config);
        const proxy2 = createYMapProxy(ymap, config);

        expect(proxy1).toBe(proxy2);
      });
    });

    describe('serialization', () => {
      it('should support toJSON()', () => {
        const ymap = doc.getMap('test');
        ymap.set('a', 1);
        ymap.set('b', 'text');
        const proxy = createYMapProxy<{ a: number; b: string }>(ymap, config);

        expect(proxy.toJSON()).toEqual({ a: 1, b: 'text' });
      });

      it('should support JSON.stringify()', () => {
        const ymap = doc.getMap('test');
        ymap.set('key', 'value');
        const proxy = createYMapProxy<{ key: string }>(ymap, config);

        expect(JSON.stringify(proxy)).toBe('{"key":"value"}');
      });

      it('should return correct Symbol.toStringTag', () => {
        const ymap = doc.getMap('test');
        const proxy = createYMapProxy(ymap, config);

        expect(Object.prototype.toString.call(proxy)).toBe(
          '[object YMapProxy]',
        );
      });

      it('should report toJSON exists via "in" operator', () => {
        const ymap = doc.getMap('test');
        const proxy = createYMapProxy(ymap, config);

        expect('toJSON' in proxy).toBe(true);
      });

      it('should report Symbol.toStringTag exists via "in" operator', () => {
        const ymap = doc.getMap('test');
        const proxy = createYMapProxy(ymap, config);

        expect(Symbol.toStringTag in proxy).toBe(true);
      });
    });
  });

  describe('Y.Array proxy', () => {
    // Helper that creates an integrated array proxy
    function createArrayProxy<T>(initialValues: T[] = []): YArrayProxy<T> {
      const ymap = doc.getMap('wrapper');
      // Create array with initial values - cast needed for Y.Array.from's strict types
      const arr = Y.Array.from(initialValues as Y.ContentType[]);
      ymap.set('arr', arr);
      const proxy = createYMapProxy<{ arr: YArrayProxy<T> }>(ymap, config);
      return proxy.arr;
    }

    // Helper for getting the underlying Y.Array
    function getUnderlyingArray(): Y.Array<unknown> {
      const ymap = doc.getMap('wrapper');
      return ymap.get('arr') as Y.Array<unknown>;
    }

    describe('basic operations', () => {
      it('should access elements by index', () => {
        const proxy = createArrayProxy([10, 20, 30]);

        expect(proxy[0]).toBe(10);
        expect(proxy[1]).toBe(20);
        expect(proxy[2]).toBe(30);
      });

      it('should return correct length', () => {
        const proxy = createArrayProxy([1, 2, 3, 4, 5]);

        expect(proxy.length).toBe(5);
      });

      it('should set elements by index', () => {
        const proxy = createArrayProxy([1, 2, 3]);

        proxy[1] = 99;

        const arr = getUnderlyingArray();
        expect(arr.get(1)).toBe(99);
        expect(proxy[1]).toBe(99);
      });
    });

    describe('push', () => {
      it('should push single item', () => {
        const proxy = createArrayProxy<number>([]);

        proxy.push(42);

        const arr = getUnderlyingArray();
        expect(arr.length).toBe(1);
        expect(arr.get(0)).toBe(42);
      });

      it('should push multiple items', () => {
        const proxy = createArrayProxy<number>([]);

        proxy.push(1, 2, 3);

        const arr = getUnderlyingArray();
        expect(arr.length).toBe(3);
      });

      it('should return new length', () => {
        const proxy = createArrayProxy([1]);

        const newLength = proxy.push(2, 3);

        expect(newLength).toBe(3);
      });
    });

    describe('pop', () => {
      it('should remove and return last element', () => {
        const proxy = createArrayProxy([1, 2, 3]);

        const popped = proxy.pop();

        const arr = getUnderlyingArray();
        expect(popped).toBe(3);
        expect(arr.length).toBe(2);
      });

      it('should return undefined for empty array', () => {
        const proxy = createArrayProxy<number>([]);

        expect(proxy.pop()).toBeUndefined();
      });
    });

    describe('shift', () => {
      it('should remove and return first element', () => {
        const proxy = createArrayProxy([1, 2, 3]);

        const shifted = proxy.shift();

        const arr = getUnderlyingArray();
        expect(shifted).toBe(1);
        expect(arr.length).toBe(2);
        expect(arr.get(0)).toBe(2);
      });

      it('should return undefined for empty array', () => {
        const proxy = createArrayProxy<number>([]);

        expect(proxy.shift()).toBeUndefined();
      });
    });

    describe('unshift', () => {
      it('should add items to the beginning', () => {
        const proxy = createArrayProxy([3]);

        proxy.unshift(1, 2);

        const arr = getUnderlyingArray();
        expect(arr.length).toBe(3);
        expect(arr.get(0)).toBe(1);
        expect(arr.get(1)).toBe(2);
        expect(arr.get(2)).toBe(3);
      });

      it('should return new length', () => {
        const proxy = createArrayProxy([1]);

        const newLength = proxy.unshift(0);

        expect(newLength).toBe(2);
      });
    });

    describe('splice', () => {
      it('should delete elements', () => {
        const proxy = createArrayProxy([1, 2, 3, 4, 5]);

        const deleted = proxy.splice(1, 2);

        const arr = getUnderlyingArray();
        expect(deleted).toEqual([2, 3]);
        expect(arr.length).toBe(3);
        expect(arr.toJSON()).toEqual([1, 4, 5]);
      });

      it('should insert elements', () => {
        const proxy = createArrayProxy([1, 4]);

        proxy.splice(1, 0, 2, 3);

        const arr = getUnderlyingArray();
        expect(arr.toJSON()).toEqual([1, 2, 3, 4]);
      });

      it('should replace elements', () => {
        const proxy = createArrayProxy([1, 2, 3]);

        proxy.splice(1, 1, 99);

        const arr = getUnderlyingArray();
        expect(arr.toJSON()).toEqual([1, 99, 3]);
      });
    });

    describe('iteration methods', () => {
      it('should support for...of iteration', () => {
        const proxy = createArrayProxy([1, 2, 3]);

        const result: number[] = [];
        for (const item of proxy) {
          result.push(item);
        }

        expect(result).toEqual([1, 2, 3]);
      });

      it('should support map()', () => {
        const proxy = createArrayProxy([1, 2, 3]);

        const doubled = proxy.map((x) => x * 2);

        expect(doubled).toEqual([2, 4, 6]);
      });

      it('should support filter()', () => {
        const proxy = createArrayProxy([1, 2, 3, 4, 5]);

        const evens = proxy.filter((x) => x % 2 === 0);

        expect(evens).toEqual([2, 4]);
      });

      it('should support find()', () => {
        const proxy = createArrayProxy([{ id: 1 }, { id: 2 }, { id: 3 }]);

        const found = proxy.find((x) => x.id === 2);

        expect(found?.id).toBe(2);
      });

      it('should return undefined from find() when not found', () => {
        const proxy = createArrayProxy([1, 2, 3]);

        expect(proxy.find((x) => x > 100)).toBeUndefined();
      });

      it('should support findIndex()', () => {
        const proxy = createArrayProxy([10, 20, 30]);

        // biome-ignore lint/complexity/useIndexOf: part of proxy
        expect(proxy.findIndex((x) => x === 20)).toBe(1);
        // biome-ignore lint/complexity/useIndexOf: part of proxy
        expect(proxy.findIndex((x) => x === 100)).toBe(-1);
      });

      it('should support indexOf()', () => {
        const proxy = createArrayProxy([10, 20, 30, 20, 40]);

        expect(proxy.indexOf(20)).toBe(1);
        expect(proxy.indexOf(30)).toBe(2);
        expect(proxy.indexOf(100)).toBe(-1);
        expect(proxy.indexOf(20, 2)).toBe(3);
        expect(proxy.indexOf(20, -3)).toBe(3);
        expect(proxy.indexOf(10, 1)).toBe(-1);
      });

      it('should support forEach()', () => {
        const proxy = createArrayProxy([1, 2, 3]);

        const result: number[] = [];
        proxy.forEach((x) => void result.push(x));

        expect(result).toEqual([1, 2, 3]);
      });

      it('should support some()', () => {
        const proxy = createArrayProxy([1, 2, 3]);

        expect(proxy.some((x) => x > 2)).toBe(true);
        expect(proxy.some((x) => x > 10)).toBe(false);
      });

      it('should support every()', () => {
        const proxy = createArrayProxy([2, 4, 6]);

        expect(proxy.every((x) => x % 2 === 0)).toBe(true);
        expect(proxy.every((x) => x < 5)).toBe(false);
      });
    });

    describe('nested arrays', () => {
      it('should handle arrays of objects', () => {
        const ymap = doc.getMap('wrapper2');
        const arr = Y.Array.from([]);
        ymap.set('items', arr);
        const proxy = createYMapProxy<{ items: { name: string }[] }>(
          ymap,
          config,
        );

        proxy.items.push({ name: 'Alice' }, { name: 'Bob' });

        expect(proxy.items.length).toBe(2);
        expect(proxy.items[0].name).toBe('Alice');
        expect(proxy.items[1].name).toBe('Bob');
      });

      it('should allow modifying nested objects in array', () => {
        const ymap = doc.getMap('wrapper3');
        const arr = Y.Array.from([]);
        ymap.set('items', arr);
        const proxy = createYMapProxy<{ items: { count: number }[] }>(
          ymap,
          config,
        );

        proxy.items.push({ count: 0 });
        proxy.items[0].count = 10;

        expect(proxy.items[0].count).toBe(10);
      });
    });

    describe('deeply nested arrays within objects', () => {
      // Test case for: { xyz: [{ qux: ["abc"] }, { qux: ["sa", "s"] }] }
      type NestedStructure = {
        bar: string;
        baz: number;
        xyz: { qux: string[] }[];
      };

      it('should set, read, and serialize nested structures', () => {
        const ymap = doc.getMap('deepNested1');
        const proxy = createYMapProxy<NestedStructure>(ymap, config);

        const data: NestedStructure = {
          bar: 'Test',
          baz: 12222,
          xyz: [{ qux: ['abc'] }, { qux: ['sa', 's'] }],
        };

        proxy.bar = data.bar;
        proxy.baz = data.baz;
        proxy.xyz = data.xyz;

        // Verify reading
        expect(proxy.xyz[0].qux[0]).toBe('abc');
        expect(proxy.xyz[1].qux[1]).toBe('s');

        // Verify JSON serialization
        expect(JSON.parse(JSON.stringify(proxy))).toEqual(data);
      });

      it('should read from manually built Yjs structure', () => {
        const ymap = doc.getMap('deepNested2');

        // Build the structure manually with Y types
        const innerArr1 = Y.Array.from(['abc']);
        const innerMap1 = new Y.Map<unknown>([['qux', innerArr1]]);
        const innerArr2 = Y.Array.from(['sa', 's']);
        const innerMap2 = new Y.Map<unknown>([['qux', innerArr2]]);
        const outerArr = Y.Array.from([innerMap1, innerMap2]);

        ymap.set('xyz', outerArr);
        ymap.set('bar', 'Test');
        ymap.set('baz', 12222);

        const proxy = createYMapProxy<NestedStructure>(ymap, config);

        expect(proxy.xyz[0].qux[0]).toBe('abc');
        expect(proxy.xyz[1].qux[0]).toBe('sa');
      });

      it('should modify nested arrays (push, set index, replace, splice)', () => {
        const ymap = doc.getMap('deepNested3');
        const proxy = createYMapProxy<NestedStructure>(ymap, config);

        proxy.xyz = [{ qux: ['a', 'b', 'c'] }];

        // Push
        proxy.xyz[0].qux.push('d');
        expect(proxy.xyz[0].qux[3]).toBe('d');

        // Set index
        proxy.xyz[0].qux[1] = 'modified';
        expect(proxy.xyz[0].qux[1]).toBe('modified');

        // Replace entire nested array
        proxy.xyz[0].qux = ['new1', 'new2'];
        expect((proxy.xyz[0].qux as YArrayProxy<string>).toJSON()).toEqual([
          'new1',
          'new2',
        ]);

        // Splice
        proxy.xyz[0].qux.splice(1, 0, 'inserted');
        expect((proxy.xyz[0].qux as YArrayProxy<string>).toJSON()).toEqual([
          'new1',
          'inserted',
          'new2',
        ]);
      });

      it('should handle triple nesting: array > object > array > object > array', () => {
        type TripleNested = {
          level1: { level2: { level3: string[] }[] }[];
        };

        const ymap = doc.getMap('tripleNested');
        const proxy = createYMapProxy<TripleNested>(ymap, config);

        proxy.level1 = [
          { level2: [{ level3: ['a', 'b'] }, { level3: ['c'] }] },
          { level2: [{ level3: ['d', 'e', 'f'] }] },
        ];

        expect(proxy.level1[0].level2[0].level3[0]).toBe('a');
        expect(proxy.level1[1].level2[0].level3.length).toBe(3);

        // Modify deeply nested
        proxy.level1[0].level2[0].level3.push('new');
        expect(proxy.level1[0].level2[0].level3[2]).toBe('new');
      });

      it('should overwrite objects containing arrays', () => {
        const ymap = doc.getMap('overwriteObj');
        const proxy = createYMapProxy<NestedStructure>(ymap, config);

        proxy.xyz = [{ qux: ['a'] }, { qux: ['b'] }, { qux: ['c'] }];

        // Overwrite at index
        proxy.xyz[1] = { qux: ['new1', 'new2'] };

        expect(proxy.xyz[0].qux[0]).toBe('a');
        expect((proxy.xyz[1].qux as YArrayProxy<string>).toJSON()).toEqual([
          'new1',
          'new2',
        ]);
        expect(proxy.xyz[2].qux[0]).toBe('c');
      });

      it('should handle replacement after reading (proxy caching)', () => {
        const ymap = doc.getMap('readThenReplace');
        const proxy = createYMapProxy<NestedStructure>(ymap, config);

        proxy.xyz = [{ qux: ['original'] }];

        // Read first (creates cached proxies)
        expect(proxy.xyz[0].qux[0]).toBe('original');

        // Replace parent object
        proxy.xyz[0] = { qux: ['replaced'] };

        expect(proxy.xyz[0].qux[0]).toBe('replaced');
      });

      it('should handle proxy-to-proxy assignment', () => {
        const ymap = doc.getMap('proxyToProxy');
        const proxy = createYMapProxy<NestedStructure>(ymap, config);

        proxy.bar = 'Test';
        proxy.baz = 100;
        proxy.xyz = [{ qux: ['a', 'b'] }];

        // Read value (returns proxy) and set it back
        const xyzValue = proxy.xyz;
        proxy.xyz = xyzValue as typeof proxy.xyz;

        expect(proxy.xyz[0].qux[0]).toBe('a');
      });

      it('should handle read-modify-write pattern (RJSF style)', () => {
        const ymap = doc.getMap('readModifyWrite');
        const proxy = createYMapProxy<NestedStructure>(ymap, config);

        proxy.bar = 'Initial';
        proxy.baz = 1;
        proxy.xyz = [{ qux: ['original'] }];

        // Read, modify, write back (simulating form state management)
        const modifiedFormData = {
          bar: `${proxy.bar} Modified`,
          baz: proxy.baz + 1,
          xyz: [...proxy.xyz, { qux: ['new item'] }],
        };

        for (const key of Object.keys(modifiedFormData)) {
          proxy[key as keyof NestedStructure] = modifiedFormData[
            key as keyof typeof modifiedFormData
          ] as never;
        }

        expect(proxy.bar).toBe('Initial Modified');
        expect(proxy.baz).toBe(2);
        expect(proxy.xyz.length).toBe(2);
        expect(proxy.xyz[1].qux[0]).toBe('new item');
      });
    });

    describe('observeDeep on nested array items (stats schema pattern)', () => {
      // This tests the pattern used in statsSchema:
      // { stats: [{ value: string, label: string }] }
      // Issue: editing stats[0].value doesn't trigger re-render

      type StatsLike = {
        stats: { value: string; label: string }[];
      };

      it('should trigger observeDeep when modifying nested object property in array', () => {
        const ymap = doc.getMap('statsTest');
        const proxy = createYMapProxy<StatsLike>(ymap, config);

        // Initialize with stats array
        proxy.stats = [
          { value: '10K+', label: 'Users' },
          { value: '99.9%', label: 'Uptime' },
        ];

        // Track observeDeep events
        const events: Y.YMapEvent<unknown>[] = [];
        ymap.observeDeep((evts) => {
          events.push(...(evts as Y.YMapEvent<unknown>[]));
        });

        // Modify nested property: stats[0].value
        proxy.stats[0].value = '20K+';

        // Verify the change was made
        expect(proxy.stats[0].value).toBe('20K+');

        // Verify observeDeep was triggered
        expect(events.length).toBeGreaterThan(0);
      });

      it('should trigger observeDeep when observing from document values level (real structure)', () => {
        // This mimics the actual document structure:
        // values (Y.Map) <- observed here
        //   └── nodeId (Y.Map)
        //         └── props (Y.Map) <- proxy wraps this
        //               └── stats (Y.Array)
        //                     └── 0 (Y.Map)
        //                           └── value (string)

        const values = doc.getMap<Y.Map<unknown>>('values');
        const nodeId = 'test-node-123';

        // Create node structure
        const propsMap = new Y.Map<unknown>();
        const nodeMap = new Y.Map<unknown>([
          ['type', 'Stats'],
          ['props', propsMap],
        ]);
        values.set(nodeId, nodeMap);

        // Create proxy for the props map (as document.getNode does)
        const proxy = createYMapProxy<StatsLike>(propsMap, config);

        // Initialize with stats array
        proxy.stats = [
          { value: '10K+', label: 'Users' },
          { value: '99.9%', label: 'Uptime' },
        ];

        // Track observeDeep events on the VALUES map (as Ytree does)
        const eventPaths: (string | number)[][] = [];
        values.observeDeep((evts) => {
          for (const evt of evts) {
            eventPaths.push(evt.path.slice());
          }
        });

        // Modify nested property: stats[0].value
        proxy.stats[0].value = '20K+';

        // Verify the change was made
        expect(proxy.stats[0].value).toBe('20K+');

        // Verify observeDeep was triggered
        expect(eventPaths.length).toBeGreaterThan(0);

        // Verify the path starts with the nodeId so Ytree can extract it
        const hasPathWithNodeId = eventPaths.some(
          (path) => path.length > 0 && path[0] === nodeId,
        );
        expect(hasPathWithNodeId).toBe(true);
      });

      it('should trigger observeDeep when modifying any nested property', () => {
        const ymap = doc.getMap('statsTest2');
        const proxy = createYMapProxy<StatsLike>(ymap, config);

        proxy.stats = [{ value: 'initial', label: 'test' }];

        const changes: string[] = [];
        ymap.observeDeep(() => {
          changes.push('changed');
        });

        // Test different modification patterns
        proxy.stats[0].value = 'new value';
        expect(changes.length).toBe(1);

        proxy.stats[0].label = 'new label';
        expect(changes.length).toBe(2);
      });

      it('should allow reading modified value immediately after set', () => {
        const ymap = doc.getMap('statsTest3');
        const proxy = createYMapProxy<StatsLike>(ymap, config);

        proxy.stats = [{ value: 'original', label: 'test' }];

        // This pattern simulates what happens when a form field changes
        const statItem = proxy.stats[0];
        statItem.value = 'modified';

        // Should be able to read back the modified value
        expect(statItem.value).toBe('modified');
        expect(proxy.stats[0].value).toBe('modified');
      });

      it('should handle multiple rapid updates to same nested property', () => {
        const ymap = doc.getMap('statsTest4');
        const proxy = createYMapProxy<StatsLike>(ymap, config);

        proxy.stats = [{ value: '0', label: 'counter' }];

        const events: unknown[] = [];
        ymap.observeDeep((evts) => {
          events.push(evts);
        });

        // Simulate rapid typing
        proxy.stats[0].value = '1';
        proxy.stats[0].value = '12';
        proxy.stats[0].value = '123';

        expect(proxy.stats[0].value).toBe('123');
        expect(events.length).toBe(3);
      });
    });

    describe('serialization', () => {
      it('should support toJSON()', () => {
        const proxy = createArrayProxy([1, 2, 3]);

        expect(proxy.toJSON()).toEqual([1, 2, 3]);
      });

      it('should return correct Symbol.toStringTag', () => {
        const proxy = createArrayProxy<number>([]);

        expect(Object.prototype.toString.call(proxy)).toBe(
          '[object YArrayProxy]',
        );
      });

      it('should report toJSON exists via "in" operator', () => {
        const proxy = createArrayProxy<number>([]);

        expect('toJSON' in proxy).toBe(true);
      });

      it('should report Symbol.toStringTag exists via "in" operator', () => {
        const proxy = createArrayProxy<number>([]);

        expect(Symbol.toStringTag in proxy).toBe(true);
      });

      it('should report Symbol.iterator exists via "in" operator', () => {
        const proxy = createArrayProxy<number>([]);

        expect(Symbol.iterator in proxy).toBe(true);
      });
    });

    describe('has trap', () => {
      it('should return true for valid indices and false for out-of-bounds', () => {
        const proxy = createArrayProxy([1, 2, 3]);

        expect(0 in proxy).toBe(true);
        expect(2 in proxy).toBe(true);
        expect(3 in proxy).toBe(false);
        expect(10 in proxy).toBe(false);
        expect('length' in proxy).toBe(true);
      });

      it('should return true for array methods', () => {
        const proxy = createArrayProxy<number>([]);

        expect('push' in proxy).toBe(true);
        expect('map' in proxy).toBe(true);
      });
    });

    describe('sparse arrays and length manipulation', () => {
      it('should fill gaps with nulls when setting beyond length', () => {
        const proxy = createArrayProxy<string | null>(['a']);

        proxy[3] = 'd';

        expect(proxy.length).toBe(4);
        expect(proxy[0]).toBe('a');
        expect(proxy[1]).toBeNull();
        expect(proxy[2]).toBeNull();
        expect(proxy[3]).toBe('d');
      });

      it('should truncate array when setting length to smaller value', () => {
        const proxy = createArrayProxy([1, 2, 3, 4, 5]);

        proxy.length = 2;

        expect(proxy.length).toBe(2);
        expect(proxy.toJSON()).toEqual([1, 2]);
      });

      it('should support Object.keys() on array proxy', () => {
        const proxy = createArrayProxy(['a', 'b', 'c']);

        const keys = Object.keys(proxy);

        expect(keys).toEqual(['0', '1', '2']);
      });

      it('should support Object.getOwnPropertyDescriptor for indices and length', () => {
        const proxy = createArrayProxy(['a', 'b']);

        const lengthDesc = Object.getOwnPropertyDescriptor(proxy, 'length');
        expect(lengthDesc?.value).toBe(2);
        expect(lengthDesc?.enumerable).toBe(false);

        const indexDesc = Object.getOwnPropertyDescriptor(proxy, '0');
        expect(indexDesc?.value).toBe('a');
        expect(indexDesc?.enumerable).toBe(true);

        const missingDesc = Object.getOwnPropertyDescriptor(proxy, '10');
        expect(missingDesc).toBeUndefined();
      });
    });
  });

  describe('RichText', () => {
    it('should wrap Y.XmlFragment', () => {
      // XmlFragment is okay to create standalone - it's only an issue
      // when you try to read/write content before integration
      const fragment = new Y.XmlFragment();
      const richText = new RichText(fragment);

      expect(richText.fragment).toBe(fragment);
    });

    it('should detect RichText with isRichText()', () => {
      const fragment = new Y.XmlFragment();
      const richText = new RichText(fragment);

      expect(isRichText(richText)).toBe(true);
      expect(isRichText({})).toBe(false);
      expect(isRichText(null)).toBe(false);
      expect(isRichText('string')).toBe(false);
    });

    it('should convert XmlFragment to RichText when reading from Y.Map', () => {
      const ymap = doc.getMap('test');
      const fragment = new Y.XmlFragment();
      ymap.set('content', fragment);

      const proxy = createYMapProxy<{ content: RichText }>(ymap, config);

      expect(isRichText(proxy.content)).toBe(true);
    });

    it('should convert RichText back to XmlFragment when writing to Y.Map', () => {
      const ymap = doc.getMap('test');
      const fragment = new Y.XmlFragment();
      const richText = new RichText(fragment);
      const proxy = createYMapProxy<{ content: RichText }>(ymap, config);

      proxy.content = richText;

      expect(ymap.get('content')).toBe(fragment);
    });

    it('should report isEmpty correctly', () => {
      // Integrate the fragment first to avoid warning when checking isEmpty
      const ymap = doc.getMap('test');
      const emptyFragment = new Y.XmlFragment();
      ymap.set('content', emptyFragment);

      const emptyRichText = new RichText(emptyFragment);

      expect(emptyRichText.isEmpty).toBe(true);
    });

    it('should use custom renderer in toReactNode()', () => {
      const ymap = doc.getMap('test');
      const fragment = new Y.XmlFragment();
      ymap.set('content', fragment);

      const mockRenderer = (f: Y.XmlFragment) => `rendered: ${f.toString()}`;
      const richText = new RichText(fragment, mockRenderer);

      expect(richText.toReactNode()).toBe('rendered: ');
    });

    it('should fall back to toString() when no renderer provided', () => {
      const ymap = doc.getMap('test');
      const fragment = new Y.XmlFragment();
      ymap.set('content', fragment);

      const richText = new RichText(fragment);

      expect(richText.toReactNode()).toBe('');
    });

    it('should cache RichText instances', () => {
      const ymap = doc.getMap('test');
      const fragment = new Y.XmlFragment();
      ymap.set('content', fragment);

      const proxy = createYMapProxy<{ content: RichText }>(ymap, config);

      const rt1 = proxy.content;
      const rt2 = proxy.content;

      expect(rt1).toBe(rt2);
    });

    it('should NOT overwrite XmlFragment when assigning a string', () => {
      const ymap = doc.getMap('richtext-protect-string');
      const fragment = new Y.XmlFragment();
      ymap.set('content', fragment);

      const proxy = createYMapProxy<{ content: RichText | string }>(
        ymap,
        config,
      );

      // Try to overwrite with a string (simulates form data assignment)
      proxy.content = 'some string value';

      // Fragment should be preserved
      expect(ymap.get('content')).toBe(fragment);
      expect(ymap.get('content')).toBeInstanceOf(Y.XmlFragment);
    });

    it('should NOT overwrite XmlFragment when assigning an object', () => {
      const ymap = doc.getMap('richtext-protect-object');
      const fragment = new Y.XmlFragment();
      ymap.set('content', fragment);

      const proxy = createYMapProxy<{ content: RichText | object }>(
        ymap,
        config,
      );

      // Try to overwrite with an object (simulates JSON form data)
      proxy.content = { type: 'doc', content: [] };

      // Fragment should be preserved
      expect(ymap.get('content')).toBe(fragment);
      expect(ymap.get('content')).toBeInstanceOf(Y.XmlFragment);
    });

    it('should allow overwriting XmlFragment when assigning RichText', () => {
      const ymap = doc.getMap('richtext-allow-richtext');
      const originalFragment = new Y.XmlFragment();
      ymap.set('content', originalFragment);

      const proxy = createYMapProxy<{ content: RichText }>(ymap, config);

      // Assign a new RichText instance
      const newFragment = new Y.XmlFragment();
      proxy.content = new RichText(newFragment);

      // Should use the new fragment
      expect(ymap.get('content')).toBe(newFragment);
    });

    it('should preserve XmlFragment in batch form data assignment', () => {
      const ymap = doc.getMap('richtext-batch');
      const fragment = new Y.XmlFragment();
      ymap.set('content', fragment);
      ymap.set('title', 'Original Title');
      ymap.set('count', 0);

      // Use a looser type to simulate how FormTest assigns form data
      const proxy = createYMapProxy<Record<string, unknown>>(ymap, config);

      // Simulate form data batch assignment (like FormTest does)
      proxy.content = 'stale richtext json'; // This should be ignored
      proxy.title = 'New Title';
      proxy.count = 42;

      // XmlFragment should be preserved
      expect(ymap.get('content')).toBe(fragment);
      expect(ymap.get('content')).toBeInstanceOf(Y.XmlFragment);

      // Other fields should be updated
      expect(ymap.get('title')).toBe('New Title');
      expect(ymap.get('count')).toBe(42);
    });
  });

  describe('transaction handling', () => {
    it('should wrap mutations in transactions', () => {
      const ymap = doc.getMap('test');
      const proxy = createYMapProxy<{ a: number; b: number }>(ymap, config);

      let transactionCount = 0;
      doc.on('afterTransaction', () => {
        transactionCount++;
      });

      proxy.a = 1;
      proxy.b = 2;

      // Each set should be a separate transaction
      expect(transactionCount).toBeGreaterThanOrEqual(2);
    });
  });

  describe('es-toolkit set/get integration', () => {
    // Tests es-toolkit/compat's set & get
    type TextSchemaProps = {
      content: string;
      tag: string;
      foo: string[];
      blub: {
        bar: string;
        baz: number;
        xyz: { qux: string[] }[];
      };
    };

    it('should update nested values via set() preserving siblings', () => {
      const ymap = doc.getMap('estoolkit1');
      const proxy = createYMapProxy<TextSchemaProps>(ymap, config);

      proxy.blub = {
        bar: 'Test',
        baz: 12222,
        xyz: [{ qux: ['abc'] }, { qux: ['sa', 's'] }],
      };

      // Update string
      set(proxy, ['blub', 'bar'], 'Updated');
      expect(proxy.blub.bar).toBe('Updated');

      // Update number
      set(proxy, ['blub', 'baz'], 999);
      expect(proxy.blub.baz).toBe(999);

      // Critical: nested arrays must still be intact
      expect(proxy.blub.xyz.length).toBe(2);
      expect(proxy.blub.xyz[0].qux[0]).toBe('abc');
      expect(proxy.blub.xyz[1].qux[1]).toBe('s');
    });

    it('should handle set() with numeric array indices', () => {
      const ymap = doc.getMap('estoolkit2');
      const proxy = createYMapProxy<TextSchemaProps>(ymap, config);

      proxy.blub = { bar: 'Test', baz: 100, xyz: [{ qux: ['a', 'b', 'c'] }] };

      // Update with string indices
      set(proxy, ['blub', 'xyz', '0', 'qux', '0'], 'modified-string');
      expect(proxy.blub.xyz[0].qux[0]).toBe('modified-string');

      // Update with numeric indices
      set(proxy, ['blub', 'xyz', 0, 'qux', 1], 'modified-number');
      expect(proxy.blub.xyz[0].qux[1]).toBe('modified-number');

      // Add new element beyond current length
      set(proxy, ['blub', 'xyz', 0, 'qux', 3], 'd');
      expect(proxy.blub.xyz[0].qux.length).toBe(4);
    });

    it('should handle sequential updates (typing simulation)', () => {
      const ymap = doc.getMap('estoolkit3');
      const proxy = createYMapProxy<TextSchemaProps>(ymap, config);

      proxy.blub = { bar: '', baz: 0, xyz: [{ qux: ['test'] }] };

      // Simulate typing character by character
      for (const text of ['H', 'He', 'Hel', 'Hello']) {
        set(proxy, ['blub', 'bar'], text);

        // Verify nested arrays preserved after each keystroke
        expect(proxy.blub.xyz[0].qux[0]).toBe('test');
        expect(proxy.blub.bar).toBe(text);
      }

      // Verify final state via toJSON
      const final = proxy.toJSON();
      expect(final.blub.bar).toBe('Hello');
      expect(final.blub.xyz).toEqual([{ qux: ['test'] }]);
    });

    it('should work with get() and set() together', () => {
      const ymap = doc.getMap('estoolkit4');
      const proxy = createYMapProxy<TextSchemaProps>(ymap, config);

      proxy.blub = { bar: 'Test', baz: 100, xyz: [{ qux: ['abc'] }] };

      // Read via get(), modify, write via set()
      const current = get(proxy, ['blub', 'bar']) as string;
      set(proxy, ['blub', 'bar'], `${current}!`);

      expect(proxy.blub.bar).toBe('Test!');
    });
  });

  describe('null and undefined handling', () => {
    it('should handle null values', () => {
      const ymap = doc.getMap('test');
      const proxy = createYMapProxy<{ nullable: string | null }>(ymap, config);

      proxy.nullable = null;

      expect(ymap.get('nullable')).toBeNull();
      expect(proxy.nullable).toBeNull();
    });

    it('should convert undefined to null', () => {
      const ymap = doc.getMap('test');
      const proxy = createYMapProxy<{ optional?: string }>(ymap, config);

      proxy.optional = undefined;

      expect(ymap.get('optional')).toBeNull();
      expect(proxy.optional).toBeNull();
    });

    it('should convert undefined elements in arrays to null', () => {
      const ymap = doc.getMap('testArrayUndefined');
      const proxy = createYMapProxy<{ items: (string | null | undefined)[] }>(
        ymap,
        config,
      );

      proxy.items = ['a', undefined, 'b'];

      const arr = ymap.get('items') as Y.Array<unknown>;
      expect(arr.length).toBe(3);
      expect(arr.get(0)).toBe('a');
      expect(arr.get(1)).toBeNull();
      expect(arr.get(2)).toBe('b');
    });

    it('should convert undefined to null when pushing to array', () => {
      const ymap = doc.getMap('testArrayPush');
      const arr = Y.Array.from([]);
      ymap.set('items', arr);
      const proxy = createYMapProxy<{
        items: YArrayProxy<string | null | undefined>;
      }>(ymap, config);

      proxy.items.push('a', undefined as unknown as string, 'b');

      expect(arr.length).toBe(3);
      expect(arr.get(0)).toBe('a');
      expect(arr.get(1)).toBeNull();
      expect(arr.get(2)).toBe('b');
    });
  });
});

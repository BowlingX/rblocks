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

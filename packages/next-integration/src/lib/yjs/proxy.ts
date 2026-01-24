import type { ReactNode } from 'react';
import * as Y from 'yjs';

const RICH_TEXT_SYMBOL = Symbol('_blocks_richtext');

export class RichText {
  readonly [RICH_TEXT_SYMBOL] = true;
  readonly #fragment: Y.XmlFragment;
  readonly #renderer: RichTextRenderer | null = null;

  constructor(fragment: Y.XmlFragment, renderer?: RichTextRenderer) {
    this.#fragment = fragment;
    this.#renderer = renderer ?? null;
  }

  get fragment(): Y.XmlFragment {
    return this.#fragment;
  }

  toReactNode(): ReactNode {
    if (!this.#renderer) {
      return this.#fragment.toString();
    }
    return this.#renderer(this.#fragment);
  }

  toString(): string {
    return this.#fragment.toString();
  }

  get isEmpty(): boolean {
    return this.#fragment.length === 0;
  }

  toJSON(): string {
    return this.toString();
  }
}

export function isRichText(value: unknown): value is RichText {
  return (
    value !== null && typeof value === 'object' && RICH_TEXT_SYMBOL in value
  );
}

export type RichTextRenderer = (fragment: Y.XmlFragment) => ReactNode;

// =============================================================================
// Proxy Configuration
// =============================================================================

export interface ProxyConfig {
  doc: Y.Doc;
  richTextRenderer?: RichTextRenderer;
}

// =============================================================================
// Caches
// =============================================================================

const proxyCache = new WeakMap<Y.Map<unknown>, object>();
const arrayProxyCache = new WeakMap<Y.Array<unknown>, unknown[]>();
const richtextCache = new WeakMap<Y.XmlFragment, RichText>();

/** Methods added by the Y.Map proxy */
export interface YMapProxyMethods<T extends Record<string, unknown>> {
  toJSON(): T;
}

/** Methods added by the Y.Array proxy */
export interface YArrayProxyMethods<T> {
  toJSON(): T[];
}

/** A proxied Y.Map with additional methods */
export type YMapProxy<T extends Record<string, unknown>> = T &
  YMapProxyMethods<T>;

/** A proxied Y.Array with additional methods */
export type YArrayProxy<T> = T[] & YArrayProxyMethods<T>;

// =============================================================================
// Y.Map Proxy
// =============================================================================

export function createYMapProxy<T extends Record<string, unknown>>(
  ymap: Y.Map<unknown>,
  config: ProxyConfig,
): YMapProxy<T> {
  const cached = proxyCache.get(ymap);
  if (cached) return cached as YMapProxy<T>;

  const proxy = new Proxy({} as YMapProxy<T>, {
    get(_, prop) {
      // Handle Symbol.toStringTag for console.log
      if (prop === Symbol.toStringTag) {
        return 'YMapProxy';
      }
      // Handle Symbol.toPrimitive for string coercion
      if (prop === Symbol.toPrimitive) {
        return () => `[YMapProxy ${JSON.stringify(ymap.toJSON())}]`;
      }
      // Handle toJSON for JSON.stringify
      if (prop === 'toJSON') {
        return () => ymap.toJSON();
      }

      const value = ymap.get(prop as string);
      return fromYjs(value, config);
    },

    set(_, prop: string, value: unknown) {
      // Check if we're trying to overwrite a Y.XmlFragment
      const existingValue = ymap.get(prop);
      if (existingValue instanceof Y.XmlFragment && !isRichText(value)) {
        // Skip assignment - keep the existing fragment
        // The fragment is the source of truth, edited via TipTap
        return true;
      }

      config.doc.transact(() => {
        ymap.set(prop, toYjs(value, config.doc));
      });
      return true;
    },

    deleteProperty(_, prop: string) {
      config.doc.transact(() => {
        ymap.delete(prop);
      });
      return true;
    },

    has(_, prop) {
      if (prop === 'toJSON') {
        return true;
      }
      if (typeof prop === 'symbol') {
        return prop === Symbol.toStringTag || prop === Symbol.toPrimitive;
      }
      return ymap.has(prop as string);
    },

    ownKeys() {
      return Array.from(ymap.keys());
    },

    getOwnPropertyDescriptor(_, prop: string) {
      if (ymap.has(prop)) {
        return { enumerable: true, configurable: true, writable: true };
      }
      return undefined;
    },
  });

  proxyCache.set(ymap, proxy);
  return proxy;
}

// =============================================================================
// Y.Array Proxy
// =============================================================================

function createYArrayProxy<T>(
  yarray: Y.Array<unknown>,
  config: ProxyConfig,
): YArrayProxy<T> {
  const cached = arrayProxyCache.get(yarray);
  if (cached) {
    return cached as YArrayProxy<T>;
  }

  const proxy = new Proxy([] as unknown as YArrayProxy<T>, {
    get(_, prop) {
      // Handle Symbol.toStringTag for console.log
      if (prop === Symbol.toStringTag) {
        return 'YArrayProxy';
      }

      // Handle Symbol.toPrimitive for string coercion
      if (prop === 'toString' || prop === Symbol.toPrimitive) {
        return () => yarray.toJSON().toString();
      }

      // Handle toJSON for JSON.stringify
      if (prop === 'toJSON') {
        return () => yarray.toJSON();
      }

      if (prop === 'length') {
        return yarray.length;
      }

      if (prop === 'push') {
        return (...items: unknown[]) => {
          config.doc.transact(() => {
            yarray.push(items.map((i) => toYjs(i, config.doc)));
          });
          return yarray.length;
        };
      }

      if (prop === 'pop') {
        return () => {
          if (yarray.length === 0) return undefined;
          const lastIndex = yarray.length - 1;
          const value = fromYjs(yarray.get(lastIndex), config);
          config.doc.transact(() => {
            yarray.delete(lastIndex, 1);
          });
          return value;
        };
      }

      if (prop === 'shift') {
        return () => {
          if (yarray.length === 0) return undefined;
          const value = fromYjs(yarray.get(0), config);
          config.doc.transact(() => {
            yarray.delete(0, 1);
          });
          return value;
        };
      }

      if (prop === 'unshift') {
        return (...items: unknown[]) => {
          config.doc.transact(() => {
            yarray.insert(
              0,
              items.map((i) => toYjs(i, config.doc)),
            );
          });
          return yarray.length;
        };
      }

      if (prop === 'splice') {
        return (start: number, deleteCount?: number, ...items: unknown[]) => {
          const deleted: unknown[] = [];
          config.doc.transact(() => {
            const actualDeleteCount = deleteCount ?? yarray.length - start;
            for (
              let i = 0;
              i < actualDeleteCount && start + i < yarray.length;
              i++
            ) {
              deleted.push(fromYjs(yarray.get(start + i), config));
            }
            yarray.delete(start, actualDeleteCount);
            if (items.length > 0) {
              yarray.insert(
                start,
                items.map((i) => toYjs(i, config.doc)),
              );
            }
          });
          return deleted;
        };
      }

      if (prop === Symbol.iterator) {
        return function* () {
          for (let i = 0; i < yarray.length; i++) {
            yield fromYjs(yarray.get(i), config);
          }
        };
      }

      if (prop === 'map') {
        return <U>(fn: (item: T, index: number, array: T[]) => U): U[] => {
          const result: U[] = [];
          for (let i = 0; i < yarray.length; i++) {
            result.push(fn(fromYjs(yarray.get(i), config) as T, i, proxy));
          }
          return result;
        };
      }

      if (prop === 'filter') {
        return (fn: (item: T, index: number, array: T[]) => boolean): T[] => {
          const result: T[] = [];
          for (let i = 0; i < yarray.length; i++) {
            const item = fromYjs(yarray.get(i), config) as T;
            if (fn(item, i, proxy)) result.push(item);
          }
          return result;
        };
      }

      if (prop === 'find') {
        return (
          fn: (item: T, index: number, array: T[]) => boolean,
        ): T | undefined => {
          for (let i = 0; i < yarray.length; i++) {
            const item = fromYjs(yarray.get(i), config) as T;
            if (fn(item, i, proxy)) return item;
          }
          return undefined;
        };
      }

      if (prop === 'findIndex') {
        return (
          fn: (item: T, index: number, array: T[]) => boolean,
        ): number => {
          for (let i = 0; i < yarray.length; i++) {
            const item = fromYjs(yarray.get(i), config) as T;
            if (fn(item, i, proxy)) return i;
          }
          return -1;
        };
      }

      if (prop === 'indexOf') {
        return (searchElement: T, fromIndex = 0): number => {
          const startIndex =
            fromIndex < 0 ? Math.max(0, yarray.length + fromIndex) : fromIndex;
          for (let i = startIndex; i < yarray.length; i++) {
            const item = fromYjs(yarray.get(i), config) as T;
            if (item === searchElement) return i;
          }
          return -1;
        };
      }

      if (prop === 'forEach') {
        return (fn: (item: T, index: number, array: T[]) => void): void => {
          for (let i = 0; i < yarray.length; i++) {
            fn(fromYjs(yarray.get(i), config) as T, i, proxy);
          }
        };
      }

      if (prop === 'some') {
        return (
          fn: (item: T, index: number, array: T[]) => boolean,
        ): boolean => {
          for (let i = 0; i < yarray.length; i++) {
            if (fn(fromYjs(yarray.get(i), config) as T, i, proxy)) return true;
          }
          return false;
        };
      }

      if (prop === 'every') {
        return (
          fn: (item: T, index: number, array: T[]) => boolean,
        ): boolean => {
          for (let i = 0; i < yarray.length; i++) {
            if (!fn(fromYjs(yarray.get(i), config) as T, i, proxy))
              return false;
          }
          return true;
        };
      }

      const index = Number(prop);
      if (!Number.isNaN(index) && index >= 0) {
        return fromYjs(yarray.get(index), config);
      }

      return undefined;
    },

    set(_, prop, value) {
      const index = Number(prop);
      if (!Number.isNaN(index) && index >= 0) {
        config.doc.transact(() => {
          if (index < yarray.length) {
            yarray.delete(index, 1);
            yarray.insert(index, [toYjs(value, config.doc)]);
          } else {
            // When setting beyond the current length, we need to handle the gap
            // Fill with nulls if there's a gap, then add the new value
            const gap = index - yarray.length;
            if (gap > 0) {
              const fillers = new Array(gap).fill(null);
              yarray.push(fillers);
            }
            yarray.push([toYjs(value, config.doc)]);
          }
        });
        return true;
      }
      // Handle setting 'length' property (e.g., arr.length = 5)
      if (prop === 'length') {
        const newLength = Number(value);
        if (!Number.isNaN(newLength) && newLength >= 0) {
          config.doc.transact(() => {
            if (newLength < yarray.length) {
              // Truncate
              yarray.delete(newLength, yarray.length - newLength);
            }
            // Growing the array is handled by actual element sets
          });
          return true;
        }
      }
      return false;
    },

    has(_, prop) {
      if (prop === 'length') {
        return true;
      }
      // Handle Symbols
      if (typeof prop === 'symbol') {
        return prop === Symbol.iterator || prop === Symbol.toStringTag;
      }
      // At this point prop is a string
      const index = Number(prop);
      if (!Number.isNaN(index) && index >= 0) {
        return index < yarray.length;
      }
      // Check for array methods and toJSON
      return prop in Array.prototype || prop === 'toJSON';
    },

    ownKeys() {
      // Return numeric indices as strings, plus 'length'
      const keys: (string | symbol)[] = [];
      for (let i = 0; i < yarray.length; i++) {
        keys.push(String(i));
      }
      keys.push('length');
      return keys;
    },

    getOwnPropertyDescriptor(_, prop) {
      if (prop === 'length') {
        return {
          value: yarray.length,
          writable: true,
          enumerable: false,
          configurable: false,
        };
      }
      const index = Number(prop);
      if (!Number.isNaN(index) && index >= 0 && index < yarray.length) {
        return {
          value: fromYjs(yarray.get(index), config),
          writable: true,
          enumerable: true,
          configurable: true,
        };
      }
      return undefined;
    },
  });

  arrayProxyCache.set(yarray, proxy);
  return proxy;
}

// =============================================================================
// Conversion Helpers
// =============================================================================

/**
 * Converts plain JavaScript values to Y.js types.
 * - Arrays become Y.Array (with items recursively converted)
 * - Objects become Y.Map (with values recursively converted)
 * - RichText wrappers become Y.XmlFragment
 * - Primitives are returned as-is
 *
 * @param value - The value to convert
 * @param doc - The Y.Doc (used for transaction context in proxy operations)
 */
export function toYjs(value: unknown, doc: Y.Doc): unknown {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'object') return value;

  // Handle RichText wrapper -> store the fragment directly
  if (isRichText(value)) {
    return value.fragment;
  }

  if (Array.isArray(value)) {
    // Recursively convert children first
    const converted = value.map((v) => toYjs(v, doc));
    // Use Y.Array constructor with initial content to avoid "not integrated" warning
    // Cast needed because Y.Array.from expects specific types but we know our values are valid
    return Y.Array.from(converted as Y.ContentType[]);
  }

  // For maps, we need to build entries and use constructor
  const entries: [string, unknown][] = [];
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    entries.push([k, toYjs(v, doc)]);
  }
  // Create Y.Map with initial entries
  return new Y.Map(entries);
}

function fromYjs(value: unknown, config: ProxyConfig): unknown {
  // XmlFragment -> wrap in RichText
  if (value instanceof Y.XmlFragment) {
    let rt = richtextCache.get(value);
    if (!rt) {
      rt = new RichText(value, config.richTextRenderer);
      richtextCache.set(value, rt);
    }
    return rt;
  }

  if (value instanceof Y.Map) {
    return createYMapProxy(value, config);
  }

  if (value instanceof Y.Array) {
    return createYArrayProxy(value, config);
  }

  return value;
}

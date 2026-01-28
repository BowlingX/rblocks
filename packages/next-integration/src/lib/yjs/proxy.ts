import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import type { ReactNode } from 'react';
import {
  prosemirrorJSONToYXmlFragment,
  yXmlFragmentToProseMirrorRootNode,
} from 'y-prosemirror';
import * as Y from 'yjs';

// ProseMirror schema for converting JSONContent to XmlFragment
const pmSchema = getSchema([StarterKit.configure({ undoRedo: false })]);

const RICH_TEXT_SYMBOL = Symbol('_blocks_richtext');

export const RICH_TEXT_PLACEHOLDER = { type: 'doc' };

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

  toJSON() {
    return RICH_TEXT_PLACEHOLDER;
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
      // Handle toJSON for JSON.stringify - use custom serialization to avoid
      // expensive XmlFragment serialization
      if (prop === 'toJSON') {
        return () => yMapToJSON(ymap);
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

      // Handle array updates - merge to preserve XmlFragments in items
      if (existingValue instanceof Y.Array && Array.isArray(value)) {
        config.doc.transact(() => {
          const ctx: ConversionContext = { pendingFragments: [] };
          mergeIntoYArray(existingValue, value, config.doc, ctx);
          processPendingFragments(ctx);
        });
        return true;
      }

      // Handle Y.Map updates - merge to preserve XmlFragments
      if (
        existingValue instanceof Y.Map &&
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        !(value instanceof Y.Map)
      ) {
        config.doc.transact(() => {
          const ctx: ConversionContext = { pendingFragments: [] };
          mergeIntoYMap(
            existingValue,
            value as Record<string, unknown>,
            config.doc,
            ctx,
          );
          processPendingFragments(ctx);
        });
        return true;
      }

      config.doc.transact(() => {
        // Create context to collect pending XmlFragments
        const ctx: ConversionContext = { pendingFragments: [] };
        const converted = toYjs(value, config.doc, ctx);

        // Set the value (this integrates all Y.js types including empty fragments)
        ymap.set(prop, converted);

        // Now populate any pending XmlFragments (they're integrated now)
        processPendingFragments(ctx);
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

      // Handle toJSON for JSON.stringify - use custom serialization to avoid
      // expensive XmlFragment serialization
      if (prop === 'toJSON') {
        return () => yArrayToJSON(yarray);
      }

      if (prop === 'length') {
        return yarray.length;
      }

      if (prop === 'push') {
        return (...items: unknown[]) => {
          config.doc.transact(() => {
            const ctx: ConversionContext = { pendingFragments: [] };
            yarray.push(items.map((i) => toYjs(i, config.doc, ctx)));
            processPendingFragments(ctx);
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
            const ctx: ConversionContext = { pendingFragments: [] };
            yarray.insert(
              0,
              items.map((i) => toYjs(i, config.doc, ctx)),
            );
            processPendingFragments(ctx);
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
              const ctx: ConversionContext = { pendingFragments: [] };
              yarray.insert(
                start,
                items.map((i) => toYjs(i, config.doc, ctx)),
              );
              processPendingFragments(ctx);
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
          const ctx: ConversionContext = { pendingFragments: [] };
          if (index < yarray.length) {
            const existingItem = yarray.get(index);

            // If existing item is a Y.Map and new value is an object,
            // merge instead of replace to preserve XmlFragments
            if (
              existingItem instanceof Y.Map &&
              value !== null &&
              typeof value === 'object' &&
              !Array.isArray(value) &&
              !(value instanceof Y.Map)
            ) {
              mergeIntoYMap(
                existingItem,
                value as Record<string, unknown>,
                config.doc,
                ctx,
              );
            } else {
              yarray.delete(index, 1);
              yarray.insert(index, [toYjs(value, config.doc, ctx)]);
            }
          } else {
            // When setting beyond the current length, we need to handle the gap
            // Fill with nulls if there's a gap, then add the new value
            const gap = index - yarray.length;
            if (gap > 0) {
              const fillers = new Array(gap).fill(null);
              yarray.push(fillers);
            }
            yarray.push([toYjs(value, config.doc, ctx)]);
          }
          processPendingFragments(ctx);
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
 * Recursively converts Y.js types to JSON, using a placeholder for XmlFragments
 * to avoid expensive XML serialization.
 */
function yMapToJSON(ymap: Y.Map<unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of ymap.entries()) {
    result[key] = yValueToJSON(value);
  }
  return result;
}

/**
 * Recursively converts Y.Array to JSON, using a placeholder for XmlFragments.
 */
function yArrayToJSON(yarray: Y.Array<unknown>): unknown[] {
  const result: unknown[] = [];
  for (let i = 0; i < yarray.length; i++) {
    result.push(yValueToJSON(yarray.get(i)));
  }
  return result;
}

/**
 * Converts any Y.js value to JSON, using a placeholder for XmlFragments.
 */
function yValueToJSON(value: unknown): unknown {
  if (value instanceof Y.XmlFragment) {
    return RICH_TEXT_PLACEHOLDER;
  }
  if (value instanceof Y.Map) {
    return yMapToJSON(value);
  }
  if (value instanceof Y.Array) {
    return yArrayToJSON(value);
  }
  return value;
}

/**
 * Merge a plain JS object into an existing Y.Map, preserving XmlFragments.
 * This is used when updating array items to avoid losing richtext content.
 */
function mergeIntoYMap(
  existingMap: Y.Map<unknown>,
  newValue: Record<string, unknown>,
  doc: Y.Doc,
  ctx?: ConversionContext,
): void {
  // Get all keys from both existing and new
  const existingKeys = new Set(existingMap.keys());
  const newKeys = new Set(Object.keys(newValue));

  // Remove keys that are no longer present (but preserve XmlFragments)
  for (const key of existingKeys) {
    if (!newKeys.has(key)) {
      const existingVal = existingMap.get(key);
      // Don't remove XmlFragments - they might still be in use
      if (!(existingVal instanceof Y.XmlFragment)) {
        existingMap.delete(key);
      }
    }
  }

  // Update/add keys from new value
  for (const [key, val] of Object.entries(newValue)) {
    const existingVal = existingMap.get(key);

    // Preserve XmlFragments - don't overwrite with string/null
    if (existingVal instanceof Y.XmlFragment) {
      // Skip - keep the existing fragment
      continue;
    }

    // Recursively merge nested Y.Maps
    if (
      existingVal instanceof Y.Map &&
      val !== null &&
      typeof val === 'object' &&
      !Array.isArray(val)
    ) {
      mergeIntoYMap(existingVal, val as Record<string, unknown>, doc, ctx);
      continue;
    }

    // Recursively merge nested Y.Arrays
    if (existingVal instanceof Y.Array && Array.isArray(val)) {
      mergeIntoYArray(existingVal, val, doc, ctx);
      continue;
    }

    const converted = toYjs(val, doc, ctx);
    existingMap.set(key, converted);
  }
}

/**
 * Merge a plain JS array into an existing Y.Array, preserving XmlFragments.
 * Items at the same index are merged to preserve richtext content.
 *
 * When a reorder is detected (same-length array with matching non-fragment
 * fingerprints in a different order), fragment content is swapped so that
 * each fragment receives the content that belonged to the item now at that
 * position. Detection is automatic — no external signal required.
 */
function mergeIntoYArray(
  existingArray: Y.Array<unknown>,
  newValue: unknown[],
  doc: Y.Doc,
  ctx?: ConversionContext,
): void {
  // Detect reorder by fingerprinting non-fragment fields
  const reorderMapping = detectFragmentReorder(existingArray, newValue);

  // Snapshot fragment content BEFORE merging (if reorder detected)
  const fragmentSnapshots = reorderMapping
    ? snapshotArrayFragments(existingArray)
    : null;

  const existingLength = existingArray.length;
  const newLength = newValue.length;

  // Update existing items (merge to preserve XmlFragments)
  for (let i = 0; i < Math.min(existingLength, newLength); i++) {
    const existingItem = existingArray.get(i);
    const newItem = newValue[i];

    // If existing item is a Y.Map and new item is an object, merge
    if (
      existingItem instanceof Y.Map &&
      newItem !== null &&
      typeof newItem === 'object' &&
      !Array.isArray(newItem)
    ) {
      mergeIntoYMap(existingItem, newItem as Record<string, unknown>, doc, ctx);
    } else if (existingItem instanceof Y.Array && Array.isArray(newItem)) {
      // Recursively merge nested arrays
      mergeIntoYArray(existingItem, newItem, doc, ctx);
    } else if (!(existingItem instanceof Y.XmlFragment)) {
      // Replace primitive values (but preserve XmlFragments)
      existingArray.delete(i, 1);
      existingArray.insert(i, [toYjs(newItem, doc, ctx)]);
    }
  }

  // Remove excess items from the end (when new array is shorter)
  if (existingLength > newLength) {
    existingArray.delete(newLength, existingLength - newLength);
  }

  // Add new items at the end (when new array is longer)
  if (newLength > existingLength) {
    const newItems = newValue
      .slice(existingLength)
      .map((item) => toYjs(item, doc, ctx));
    existingArray.push(newItems as Y.ContentType[]);
  }

  // After merge: swap fragment content based on detected reorder
  if (reorderMapping && fragmentSnapshots) {
    applyFragmentReorder(existingArray, reorderMapping, fragmentSnapshots);
  }
}

// =============================================================================
// Fragment reorder detection & application
// =============================================================================

/**
 * Detect whether newValue is a reorder of existingArray by comparing
 * non-fragment fields (fingerprints). Returns a mapping of newIdx → oldIdx,
 * or null if no reorder was detected.
 *
 * Conditions for detection:
 * - Same array length (reorder doesn't add/remove items)
 * - All items are Y.Maps with at least one XmlFragment
 * - Non-fragment fields uniquely identify each item
 *
 * Falls back to null (index-based merge) when fingerprints are ambiguous.
 */
function detectFragmentReorder(
  existingArray: Y.Array<unknown>,
  newValue: unknown[],
): Map<number, number> | null {
  if (existingArray.length !== newValue.length || existingArray.length === 0) {
    return null;
  }

  // Fingerprint existing Y.Map items, collecting fragment keys
  const allFragmentKeys = new Set<string>();
  const existingFingerprints: string[] = [];

  for (let i = 0; i < existingArray.length; i++) {
    const item = existingArray.get(i);
    if (!(item instanceof Y.Map)) return null;

    const { fingerprint, fragmentKeys } = fingerprintYMap(item);
    existingFingerprints.push(fingerprint);
    for (const k of fragmentKeys) allFragmentKeys.add(k);
  }

  // No fragments anywhere — nothing to reorder
  if (allFragmentKeys.size === 0) return null;

  // Fingerprint new items, excluding fragment keys
  const newFingerprints: string[] = [];
  for (const item of newValue) {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) {
      return null;
    }
    newFingerprints.push(
      fingerprintPlainObject(item as Record<string, unknown>, allFragmentKeys),
    );
  }

  // Quick check: already in order → no swap needed
  let isIdentity = true;
  for (let i = 0; i < existingFingerprints.length; i++) {
    if (existingFingerprints[i] !== newFingerprints[i]) {
      isIdentity = false;
      break;
    }
  }
  if (isIdentity) return null;

  // Build mapping: newIdx → existingIdx (greedy match)
  const mapping = new Map<number, number>();
  const usedExisting = new Set<number>();

  for (let newIdx = 0; newIdx < newValue.length; newIdx++) {
    const fp = newFingerprints[newIdx];
    let matched = false;

    for (let existIdx = 0; existIdx < existingArray.length; existIdx++) {
      if (usedExisting.has(existIdx)) continue;
      if (existingFingerprints[existIdx] === fp) {
        mapping.set(newIdx, existIdx);
        usedExisting.add(existIdx);
        matched = true;
        break;
      }
    }

    if (!matched) return null; // Can't match — not a pure reorder
  }

  return mapping;
}

/**
 * Fingerprint a Y.Map by its non-fragment entries.
 * Returns the fingerprint string and the set of keys that hold XmlFragments.
 */
function fingerprintYMap(ymap: Y.Map<unknown>): {
  fingerprint: string;
  fragmentKeys: Set<string>;
} {
  const entries: [string, unknown][] = [];
  const fragmentKeys = new Set<string>();

  for (const [key, value] of ymap.entries()) {
    if (value instanceof Y.XmlFragment) {
      fragmentKeys.add(key);
    } else {
      entries.push([key, yValueToJSON(value)]);
    }
  }

  entries.sort((a, b) => a[0].localeCompare(b[0]));
  return { fingerprint: JSON.stringify(entries), fragmentKeys };
}

/**
 * Fingerprint a plain JS object, excluding keys known to hold fragments.
 */
function fingerprintPlainObject(
  obj: Record<string, unknown>,
  fragmentKeys: Set<string>,
): string {
  const entries: [string, unknown][] = [];

  for (const [key, value] of Object.entries(obj)) {
    if (fragmentKeys.has(key)) continue;
    entries.push([key, value]);
  }

  entries.sort((a, b) => a[0].localeCompare(b[0]));
  return JSON.stringify(entries);
}

/**
 * Snapshot all XmlFragment content in an array's Y.Map items.
 * Returns a map from array index to a map of field name → ProseMirror JSON.
 */
function snapshotArrayFragments(
  yarray: Y.Array<unknown>,
): Map<number, Map<string, Record<string, unknown>>> {
  const snapshots = new Map<number, Map<string, Record<string, unknown>>>();

  for (let i = 0; i < yarray.length; i++) {
    const item = yarray.get(i);
    if (!(item instanceof Y.Map)) continue;

    const fragmentMap = new Map<string, Record<string, unknown>>();
    for (const [key, value] of item.entries()) {
      if (value instanceof Y.XmlFragment) {
        const node = yXmlFragmentToProseMirrorRootNode(value, pmSchema);
        fragmentMap.set(key, node.toJSON() as Record<string, unknown>);
      }
    }
    if (fragmentMap.size > 0) {
      snapshots.set(i, fragmentMap);
    }
  }

  return snapshots;
}

/**
 * Rewrite fragment content according to a reorder mapping (newIdx → oldIdx).
 * Each fragment at newIdx receives the content that was at oldIdx before the merge.
 */
function applyFragmentReorder(
  yarray: Y.Array<unknown>,
  mapping: Map<number, number>,
  snapshots: Map<number, Map<string, Record<string, unknown>>>,
): void {
  for (const [newIdx, oldIdx] of mapping) {
    if (newIdx === oldIdx) continue;

    const oldFragments = snapshots.get(oldIdx);
    if (!oldFragments) continue;

    const targetMap = yarray.get(newIdx);
    if (!(targetMap instanceof Y.Map)) continue;

    for (const [key, json] of oldFragments) {
      const fragment = targetMap.get(key);
      if (fragment instanceof Y.XmlFragment) {
        fragment.delete(0, fragment.length);
        populateFragment(
          fragment,
          json as { type: string; content?: unknown[] },
        );
      }
    }
  }
}

/**
 * Check if a value looks like ProseMirror JSONContent.
 * ProseMirror documents have a distinctive structure: { type: 'doc', content: [...] }
 */
function isProseMirrorJson(
  value: unknown,
): value is { type: string; content?: unknown[] } {
  if (value == null || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  // Check for doc type with content array, or block-level nodes
  return (
    typeof obj.type === 'string' &&
    (obj.type === 'doc' ||
      obj.type === 'paragraph' ||
      obj.type === 'heading' ||
      obj.type === 'bulletList' ||
      obj.type === 'orderedList' ||
      obj.type === 'blockquote' ||
      obj.type === 'codeBlock') &&
    (obj.content === undefined || Array.isArray(obj.content))
  );
}

/**
 * Context for collecting pending XmlFragments during conversion.
 * Fragments are created empty, then populated after the whole structure is integrated.
 */
export interface ConversionContext {
  pendingFragments: Array<{
    fragment: Y.XmlFragment;
    json: { type: string; content?: unknown[] };
  }>;
}

/**
 * Populate an already-integrated XmlFragment with ProseMirror JSON content.
 */
function populateFragment(
  fragment: Y.XmlFragment,
  json: { type: string; content?: unknown[] },
): void {
  // Wrap non-doc nodes in a doc structure
  const docJson = json.type === 'doc' ? json : { type: 'doc', content: [json] };
  prosemirrorJSONToYXmlFragment(pmSchema, docJson, fragment);
}

/**
 * Process all pending fragments by populating them with their JSON content.
 * This must be called after the containing structure has been integrated into the doc.
 */
export function processPendingFragments(ctx: ConversionContext): void {
  for (const { fragment, json } of ctx.pendingFragments) {
    populateFragment(fragment, json);
  }
  ctx.pendingFragments.length = 0;
}

/**
 * Converts plain JavaScript values to Y.js types.
 * - ProseMirror JSONContent becomes Y.XmlFragment (populated after integration)
 * - Arrays become Y.Array (with items recursively converted)
 * - Objects become Y.Map (with values recursively converted)
 * - RichText wrappers become Y.XmlFragment
 * - Primitives are returned as-is
 *
 * @param value - The value to convert
 * @param doc - The Y.Doc (used for transaction context in proxy operations)
 * @param ctx - Optional context for collecting pending XmlFragments
 */
export function toYjs(
  value: unknown,
  doc: Y.Doc,
  ctx?: ConversionContext,
): unknown {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'object') return value;

  // Handle RichText wrapper -> store the fragment directly
  if (isRichText(value)) {
    return value.fragment;
  }

  // Handle raw Y.js types - preserve them as-is
  if (
    value instanceof Y.XmlFragment ||
    value instanceof Y.Map ||
    value instanceof Y.Array
  ) {
    return value;
  }

  // Handle ProseMirror JSONContent -> create empty fragment, populate later
  if (isProseMirrorJson(value)) {
    const fragment = new Y.XmlFragment();
    if (ctx) {
      // Register for post-integration population
      ctx.pendingFragments.push({ fragment, json: value });
    }
    return fragment;
  }

  if (Array.isArray(value)) {
    // Recursively convert children first
    const converted = value.map((v) => toYjs(v, doc, ctx));
    // Use Y.Array constructor with initial content to avoid "not integrated" warning
    // Cast needed because Y.Array.from expects specific types but we know our values are valid
    return Y.Array.from(converted as Y.ContentType[]);
  }

  // For maps, we need to build entries and use constructor
  const entries: [string, unknown][] = [];
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    entries.push([k, toYjs(v, doc, ctx)]);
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

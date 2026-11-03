import { describe, expect, it } from 'vitest'

import {
  VARIANT_DOCUMENT_ID as DOC,
  makeVariant,
} from '#cms/document-variants/__tests__/variant-fixtures.js'

import { resolveVariantId } from './document-target.js'

const a = makeVariant({ rowId: 'a', orderIndex: 'a0' })
const b = makeVariant({ rowId: 'b', orderIndex: 'm0' })
const c = makeVariant({ rowId: 'c', orderIndex: 'z0' })
const variants = [a, b, c]

describe('resolveVariantId', () => {
  it('keeps a valid active variant id', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: 'b',
        defaultVariantIdFromDb: 'a',
        variants,
        activeVariant: b,
        loading: false,
      }),
    ).toBe('b')
  })

  it('falls back to the db default when the id is missing/stale', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: 'deleted',
        defaultVariantIdFromDb: 'a',
        variants,
        activeVariant: null,
        loading: false,
      }),
    ).toBe('a')
  })

  it('picks the highest orderIndex when no id and no valid default', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: null,
        defaultVariantIdFromDb: null,
        variants,
        activeVariant: null,
        loading: false,
      }),
    ).toBe('c')
  })

  it('ignores a default that is itself not in the list', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: 'deleted',
        defaultVariantIdFromDb: 'also-deleted',
        variants,
        activeVariant: null,
        loading: false,
      }),
    ).toBe('c')
  })

  it('defers an unvalidated explicit id instead of using it as the room name while loading', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: 'b',
        defaultVariantIdFromDb: 'a',
        variants,
        activeVariant: null,
        loading: true,
      }),
    ).toBeNull()
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: 'b',
        defaultVariantIdFromDb: 'a',
        variants: [],
        activeVariant: null,
        loading: false,
      }),
    ).toBeNull()
  })

  it('passes an explicit id through while loading only when it matches the db default', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: 'a',
        defaultVariantIdFromDb: 'a',
        variants: [],
        activeVariant: null,
        loading: true,
      }),
    ).toBe('a')
  })

  it('resolves to null without a document id', () => {
    expect(
      resolveVariantId({
        documentId: null,
        variantId: 'b',
        defaultVariantIdFromDb: 'a',
        variants: [],
        activeVariant: null,
        loading: false,
      }),
    ).toBeNull()
  })

  it('falls back to the db default while loading/empty when no id is set', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: null,
        defaultVariantIdFromDb: 'a',
        variants,
        activeVariant: null,
        loading: true,
      }),
    ).toBe('a')
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: null,
        defaultVariantIdFromDb: 'a',
        variants: [],
        activeVariant: null,
        loading: false,
      }),
    ).toBe('a')
  })

  it('opens a template in its baseline variant, keyed by the document id', () => {
    expect(
      resolveVariantId({
        documentId: DOC,
        variantId: null,
        defaultVariantIdFromDb: DOC,
        variants: [],
        activeVariant: null,
        loading: true,
      }),
    ).toBe(DOC)
  })
})

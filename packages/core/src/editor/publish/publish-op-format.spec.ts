import { createIntl } from 'react-intl'
import { describe, expect, it } from 'vitest'

import type { PublishOp } from '#cms/publish'
import type { CollectionRegistry } from '#schema/collection.js'

import { detailLabel, sourceLabel, variantSuffix } from './publish-op-format.js'

const intl = createIntl({ locale: 'en' })

const op = (overrides: Record<string, unknown>) =>
  ({
    __typename: 'PublishOperationPublishContent',
    tree: 'document',
    operation: 'publish_content',
    targetId: '0123456789abcdef',
    documentSource: null,
    symbolSource: null,
    ...overrides,
  }) as unknown as PublishOp

const page = (name: string, slug: string | null = 'about') => ({
  __typename: 'PageNode',
  rowId: 'page-1',
  name,
  slug,
})

describe('sourceLabel', () => {
  it('prefers the document name, then its slug, then Untitled', () => {
    expect(sourceLabel(op({ documentSource: page('About') }), intl)).toBe(
      'About',
    )
    expect(sourceLabel(op({ documentSource: page(' ') }), intl)).toBe('about')
    expect(sourceLabel(op({ documentSource: page('', null) }), intl)).toBe(
      'Untitled',
    )
  })

  it('falls back to the symbol source', () => {
    const symbolSource = { __typename: 'Symbol', name: '', slug: 'hero' }
    expect(sourceLabel(op({ symbolSource }), intl)).toBe('hero')
  })

  it('labels a delete op by the deleted node', () => {
    const deleted = op({
      __typename: 'PublishOperationDelete',
      operation: 'delete',
      deletedNode: { name: 'Winter', slug: 'winter' },
    })
    expect(sourceLabel(deleted, intl)).toBe('Winter')
  })

  it('names a collection item by its collection label, else its name', () => {
    const item = op({
      tree: 'collection',
      collectionName: 'authors',
      itemTitle: 'David',
    })
    const collections = {
      authors: { label: 'Autoren' },
    } as unknown as CollectionRegistry
    expect(sourceLabel(item, intl, collections)).toBe('Autoren: David')
    expect(sourceLabel(item, intl)).toBe('authors: David')
  })

  it('shows the tree and a short target id without any source', () => {
    expect(sourceLabel(op({}), intl)).toBe('document: 01234567…')
  })
})

describe('variantSuffix', () => {
  it('is empty for ops without a variant', () => {
    expect(variantSuffix(op({}), intl)).toBeNull()
    expect(
      variantSuffix(
        op({ __typename: 'PublishOperationAdd', operation: 'add' }),
        intl,
      ),
    ).toBeNull()
  })

  it('names the variant and its schedule window', () => {
    expect(
      variantSuffix(op({ variant: { displayName: 'Summer' } }), intl),
    ).toBe('· Summer')
    expect(
      variantSuffix(
        op({ variant: { displayName: 'Summer', startAt: '2026-06-01' } }),
        intl,
      ),
    ).toMatch(/^· Summer \(.+ – …\)$/u)
  })
})

describe('detailLabel', () => {
  it('describes slug, add and move details', () => {
    expect(
      detailLabel(
        op({ __typename: 'PublishOperationRenameSlug', newSlug: 'new' }),
        intl,
      ),
    ).toBe('→ new')
    expect(
      detailLabel(
        op({ __typename: 'PublishOperationAdd', addedSlug: 'fresh' }),
        intl,
      ),
    ).toBe('(fresh)')
    expect(detailLabel(op({ __typename: 'PublishOperationMove' }), intl)).toBe(
      'moved to root',
    )
    expect(
      detailLabel(
        op({ __typename: 'PublishOperationMove', newParentId: 'p' }),
        intl,
      ),
    ).toBe('moved')
  })

  it('has no detail for other operations', () => {
    expect(detailLabel(op({}), intl)).toBeNull()
  })
})

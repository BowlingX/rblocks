import type { ComponentProps, PropsWithChildren } from 'react'

import { renderHook, waitFor } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { expect, test } from 'vitest'

import { createHarness } from '#cms/symbol-tree/__tests__/apollo-harness.jsx'
import { CheckTreeSlugQuery } from '#cms/tree-core'
import {
  TREE_ROOT_OPTION_ID,
  type TreeLocationNode,
  TreeLocationProvider,
} from '#editor/tree-location'
import { errorMessages } from '#errors/error-messages.js'

import { type SlugCheck, useSlugInfo } from './slug-check.js'

const node = (
  id: string,
  parentId: string | null,
  slugPath: string | null,
): TreeLocationNode => ({
  id,
  parentId,
  hasChildren: true,
  name: id,
  slug: slugPath,
  slugPath,
  nodeType: slugPath === null ? 'folder' : 'document',
})

/** A page with a folder below it, whose name is no part of a path. */
const NODES = [
  node('campaigns', null, 'campaigns'),
  node('drafts', 'campaigns', null),
]

const LOCATION: ComponentProps<typeof TreeLocationProvider>['value'] = {
  source: {
    getChildren: () => [],
    getParent: () => null,
    getNode: (id) => NODES.find((candidate) => candidate.id === id) ?? null,
  },
  getNodeLabel: ({ name }) => name,
  getNodeIcon: () => null,
  isNodeSelectable: () => true,
}

interface Asked {
  location?: string
  slug?: string
  homepage?: boolean
  /** The slug that gets the answer, when it is typed later. */
  typed?: string
}

function setup(
  { typed, ...asked }: Asked,
  check?: Omit<SlugCheck, '__typename'>,
) {
  const options = {
    tree: 'document' as const,
    location: TREE_ROOT_OPTION_ID,
    slug: 'about',
    homepage: false,
    ...asked,
  }
  const { tree, location } = options
  const slug = typed ?? options.slug
  const parentId = location === TREE_ROOT_OPTION_ID ? null : location
  const { wrapper: Apollo, operations } = createHarness([
    {
      request: {
        query: CheckTreeSlugQuery,
        variables: { tree, slug, parentId },
      },
      ...(check
        ? {
            result: {
              data: {
                checkTreeSlug: { __typename: 'TreeSlugCheck', ...check },
              },
            },
          }
        : { error: new Error('offline') }),
    },
  ])
  const { result, rerender } = renderHook(useSlugInfo, {
    initialProps: options,
    wrapper: ({ children }: PropsWithChildren) => (
      <IntlProvider locale="en">
        <Apollo>
          <TreeLocationProvider value={LOCATION}>
            {children}
          </TreeLocationProvider>
        </Apollo>
      </IntlProvider>
    ),
  })
  return {
    info: () => result.current,
    operations,
    type: () => rerender({ ...options, slug }),
  }
}

const FREE = { problem: null, holderName: null }

test('shows the path at once and checks it off with the answer', async () => {
  const { info } = setup({}, { ...FREE, slugPath: 'about' })
  expect(info()).toEqual({ message: '/about' })
  await waitFor(() =>
    expect(info()).toEqual({ message: '/about', status: 'success' }),
  )
})

test('shows the path of the location before there is a slug, without asking', () => {
  const root = setup({ slug: '' })
  expect(root.info()).toEqual({ message: '/' })
  expect(root.operations).toEqual([])
  expect(setup({ slug: '', location: 'drafts' }).info()).toEqual({
    message: '/campaigns',
  })
})

test('asks once for a slug that starts to be typed', async () => {
  const { info, operations, type } = setup(
    { slug: '', typed: 'about' },
    { ...FREE, slugPath: 'about' },
  )
  type()
  await waitFor(() =>
    expect(info()).toEqual({ message: '/about', status: 'success' }),
  )
  expect(operations).toHaveLength(1)
})

test('continues the path of the page a folder is in', () => {
  expect(setup({ location: 'drafts' }).info()).toEqual({
    message: '/campaigns/about',
  })
})

test('checks an empty slug that makes the homepage', async () => {
  const { info } = setup(
    { slug: '', homepage: true },
    { ...FREE, slugPath: '' },
  )
  await waitFor(() =>
    expect(info()).toEqual({ message: '/', status: 'success' }),
  )
})

test('names the holder of a slug, or the reason it cannot be used', async () => {
  const taken = setup(
    {},
    { problem: 'SLUG_CONFLICT', holderName: 'Team', slugPath: 'about' },
  )
  await waitFor(() =>
    expect(taken.info()).toEqual({
      message: '“Team” already uses /about',
      status: 'error',
    }),
  )
  const unnamed = setup(
    {},
    { problem: 'SLUG_CONFLICT', holderName: '', slugPath: 'about' },
  )
  await waitFor(() =>
    expect(unnamed.info()).toEqual({
      message: errorMessages.SLUG_CONFLICT.defaultMessage,
      status: 'error',
    }),
  )
  const invalid = setup(
    {},
    { problem: 'INVALID_SLUG', holderName: null, slugPath: 'about' },
  )
  await waitFor(() =>
    expect(invalid.info()).toEqual({
      message: expect.stringMatching(/^Slugs may only contain/u),
      status: 'error',
    }),
  )
})

test('leaves a location that is gone to its own field', async () => {
  const { info, operations } = setup(
    {},
    { problem: 'TREE_PARENT_MISSING', holderName: null, slugPath: null },
  )
  await waitFor(() => expect(operations).toHaveLength(1))
  expect(info()).toEqual({ message: '/about' })
})

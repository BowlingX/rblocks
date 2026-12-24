import type { PropsWithChildren } from 'react'

import { CombinedGraphQLErrors } from '@apollo/client'
import { act, renderHook } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { expect, test, vi } from 'vitest'

import type { TreeSlugProblem } from '#gql/graphql.js'

import { createHarness } from '#cms/symbol-tree/__tests__/apollo-harness.jsx'
import { CheckTreeSlugQuery } from '#cms/tree-core'
import { TREE_ROOT_OPTION_ID } from '#editor/tree-location'
import { defineDocument, field } from '#schema'

import type { SlugCheck } from './slug-check.js'

import { useCreateSteps } from './use-create-steps.js'
import { typeProperties } from './use-start-properties.js'

const landing = defineDocument({
  type: 'landing',
  meta: field.object({ title: field.string({ label: 'Title' }) }),
})

const NODE = { rowId: 'row', documentId: 'document' }

const refused = (code: string, extensions = {}) =>
  new CombinedGraphQLErrors({
    errors: [{ message: 'refused', extensions: { code, ...extensions } }],
  })

const answer = (
  problem: TreeSlugProblem | null = null,
  holderName: string | null = null,
): SlugCheck => ({
  __typename: 'TreeSlugCheck',
  slugPath: 'about',
  problem,
  holderName,
})

interface SetupOptions {
  properties?: boolean
  reload?: () => Promise<unknown>
}

function setup(
  checks: SlugCheck[],
  { properties = true, reload }: SetupOptions = {},
) {
  const harness = createHarness(
    checks.map((checkTreeSlug) => ({
      request: {
        query: CheckTreeSlugQuery,
        variables: { tree: 'document', slug: 'about', parentId: null },
      },
      result: { data: { checkTreeSlug } },
    })),
  )
  const onCreate = vi.fn(async () => NODE)
  const onCreated = vi.fn()
  const { result } = renderHook(
    () =>
      useCreateSteps({
        tree: 'document',
        details: {
          name: ' About ',
          slug: 'about',
          parent: TREE_ROOT_OPTION_ID,
        },
        start: START,
        properties: properties ? PROPERTIES : null,
        reload: reload ?? null,
        singlePage: !properties && !reload,
        values: VALUES,
        createFailed: { id: 'failed', defaultMessage: 'Could not create it.' },
        onCreate,
        onCreated,
      }),
    {
      wrapper: ({ children }: PropsWithChildren) => (
        <IntlProvider locale="en">
          <harness.wrapper>{children}</harness.wrapper>
        </IntlProvider>
      ),
    },
  )
  return {
    onCreate,
    onCreated,
    steps: () => result.current,
    submitDetails: () => act(() => result.current.submitDetails()),
    submitProperties: () => act(() => result.current.submitProperties()),
  }
}

const START = { type: 'landing' }
const VALUES = { title: 'About us' }
const PROPERTIES = typeProperties(landing)

test('asks for the properties before it creates', async () => {
  const flow = setup([answer()])
  await flow.submitDetails()
  expect(flow.steps().page).toBe('properties')
  expect(flow.onCreate).not.toHaveBeenCalled()

  await flow.submitProperties()
  expect(flow.onCreate).toHaveBeenCalledWith({
    name: 'About',
    slug: 'about',
    parentId: null,
    type: 'landing',
    properties: VALUES,
    fields: ['title'],
  })
  expect(flow.onCreated).toHaveBeenCalledWith(NODE)
})

test('creates at once without properties', async () => {
  const flow = setup([], { properties: false })
  await flow.submitDetails()
  expect(flow.onCreate).toHaveBeenCalledWith({
    name: 'About',
    slug: 'about',
    parentId: null,
    type: 'landing',
  })
})

test('drops the answer of a check once the details changed', async () => {
  const flow = setup([answer()])
  await act(async () => {
    const submitted = flow.steps().submitDetails()
    flow.steps().editDetails()
    await submitted
  })
  expect(flow.steps()).toMatchObject({ page: 'details', submitting: false })
})

test('asks again for the values of a template before it goes on', async () => {
  const reload = vi.fn(async () => {})
  reload.mockRejectedValueOnce(new Error('offline'))
  const flow = setup([answer()], { properties: false, reload })
  await flow.submitDetails()
  expect(flow.steps()).toMatchObject({
    page: 'details',
    errors: { details: { __errors: ['Could not create it.'] } },
  })

  await flow.submitDetails()
  expect(reload).toHaveBeenCalledTimes(2)
  expect(flow.steps().errors.details).toBeUndefined()
  expect(flow.onCreate).not.toHaveBeenCalled()
})

test('stays on the details for a slug that is taken, naming its holder', async () => {
  const flow = setup([answer('SLUG_CONFLICT', 'Team')])
  await flow.submitDetails()
  expect(flow.steps()).toMatchObject({
    page: 'details',
    errors: {
      details: { slug: { __errors: ['“Team” already uses /about'] } },
    },
  })
})

test('goes back to the details for a slug taken meanwhile', async () => {
  const flow = setup([answer(), answer('SLUG_CONFLICT', 'Team')])
  flow.onCreate.mockRejectedValueOnce(refused('SLUG_CONFLICT'))
  await flow.submitDetails()
  await flow.submitProperties()
  expect(flow.steps()).toMatchObject({
    page: 'details',
    submitting: false,
    errors: {
      details: { slug: { __errors: ['“Team” already uses /about'] } },
    },
  })
})

test('marks the slug even when the second check does not answer', async () => {
  const flow = setup([answer()])
  flow.onCreate.mockRejectedValueOnce(refused('HOMEPAGE_TAKEN'))
  await flow.submitDetails()
  await flow.submitProperties()
  expect(flow.steps().errors.details).toMatchObject({
    slug: { __errors: [expect.stringContaining('homepage already')] },
  })
})

test('marks the location when its parent is gone', async () => {
  const flow = setup([answer()])
  flow.onCreate.mockRejectedValueOnce(refused('TREE_PARENT_MISSING'))
  await flow.submitDetails()
  await flow.submitProperties()
  expect(flow.steps()).toMatchObject({
    page: 'details',
    errors: { details: { parent: { __errors: [expect.any(String)] } } },
  })
})

test('marks what the document starts from when its template is gone', async () => {
  const flow = setup([answer()])
  const fieldErrors = [{ path: 'templateId', message: 'It is gone' }]
  flow.onCreate.mockRejectedValueOnce(refused('INVALID_INPUT', { fieldErrors }))
  await flow.submitDetails()
  await flow.submitProperties()
  expect(flow.steps()).toMatchObject({
    page: 'details',
    errors: { details: { start: { __errors: ['It is gone'] } } },
  })
})

test('keeps any other failure on the page it happened on', async () => {
  const flow = setup([answer()])
  flow.onCreate.mockRejectedValueOnce(new Error('offline'))
  await flow.submitDetails()
  await flow.submitProperties()
  expect(flow.steps()).toMatchObject({
    page: 'properties',
    errors: { properties: { __errors: ['Could not create it.'] } },
  })
})

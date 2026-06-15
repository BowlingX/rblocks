import {
  HttpResponse,
  type GraphQLQuery,
  type GraphQLResponseResolver,
  type GraphQLVariables,
} from 'msw'
import { expect, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import {
  mockFetchDraftPageBySlugQueryBlocks,
  mockFetchPublishedPageBySlugQueryBlocks,
  type FetchDraftPageBySlugQuery,
  type FetchPublishedPageBySlugQuery,
} from '../__mocks__/msw.js'
import { FetchAndInspect } from './fetch-and-render.js'

type PublishedTreeMock = NonNullable<
  FetchPublishedPageBySlugQuery['resolvePublishedPage']
>
type PageNodeMock = Extract<
  NonNullable<FetchDraftPageBySlugQuery['resolvePage']>,
  { __typename: 'PageNode' }
>
type ActiveVariantMock = NonNullable<PublishedTreeMock['activeVariant']>

const ok =
  <Q extends GraphQLQuery>(data: Q): GraphQLResponseResolver<Q> =>
  () =>
    HttpResponse.json({ data })

const assertVarsThenOk =
  <Q extends GraphQLQuery, V extends GraphQLVariables>(
    assertVars: (vars: V) => void,
    data: Q,
  ): GraphQLResponseResolver<Q, V> =>
  ({ variables }) => {
    assertVars(variables)
    return HttpResponse.json({ data })
  }

const meta = preview.meta({
  title: 'CMS/Static/fetchDocumentBySlug',
  component: FetchAndInspect,
  parameters: { layout: 'padded' },
})

function pageNode(
  title: string,
  variantSlug: string,
  displayName: ActiveVariantMock['displayName'],
  startAt: ActiveVariantMock['startAt'] = null,
  endAt: ActiveVariantMock['endAt'] = null,
  metadata: ActiveVariantMock['publishedMetadata'] = {},
): PageNodeMock {
  return {
    __typename: 'PageNode',
    inlinedSymbolIds: [],
    resolvedDocument: {
      root: [
        {
          id: `n-${variantSlug}`,
          type: 'hero',
          props: { title },
          children: [],
        },
      ],
    },
    activeVariant: {
      __typename: 'DocumentVariant',
      rowId: `v-${variantSlug}`,
      documentId: `d-${variantSlug}`,
      displayName,
      startAt,
      endAt,
      publishedMetadata: metadata,
    } satisfies ActiveVariantMock,
  }
}

function publishedNode(
  ...args: Parameters<typeof pageNode>
): PublishedTreeMock {
  const { __typename: _drop, ...rest } = pageNode(...args)
  return {
    ...rest,
    __typename: 'PublishedTree',
    breadcrumb: {
      __typename: 'PublishedTreeConnection',
      nodes: [],
    },
  }
}

/**
 * Default-only publish: helper returns the default variant + its content.
 */
export const DefaultVariant = meta.story({
  args: { slug: '/about' },
  parameters: {
    msw: {
      handlers: [
        mockFetchPublishedPageBySlugQueryBlocks(
          ok({
            __typename: 'Query',
            resolvePublishedPage: publishedNode(
              'Welcome',
              'default',
              'Default',
            ),
          }),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByTestId('first-node-title')).toHaveTextContent(
        'Welcome',
      )
    })
    expect(canvas.getByTestId('resolved-variant')).toHaveTextContent(
      'v-default',
    )
  },
})

/**
 * Active christmas window: the helper forwards `at` to the GraphQL request
 * and returns the christmas variant.
 */
export const ChristmasWindowActive = meta.story({
  args: { slug: '/about', options: { at: new Date('2026-12-15T00:00:00Z') } },
  parameters: {
    msw: {
      handlers: [
        mockFetchPublishedPageBySlugQueryBlocks(
          assertVarsThenOk(
            (vars) => expect(vars.at).toBe('2026-12-15T00:00:00.000Z'),
            {
              __typename: 'Query',
              resolvePublishedPage: publishedNode(
                'Ho ho ho',
                'christmas',
                'Christmas',
                '2026-12-01T00:00:00Z',
                '2026-12-26T00:00:00Z',
              ),
            },
          ),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByTestId('first-node-title')).toHaveTextContent(
        'Ho ho ho',
      )
    })
    expect(canvas.getByTestId('resolved-variant')).toHaveTextContent(
      'v-christmas',
    )
  },
})

/**
 * Window expired: backend already resolved to default; helper passes it
 * through.
 */
export const ChristmasWindowExpired = meta.story({
  args: { slug: '/about', options: { at: new Date('2027-02-01T00:00:00Z') } },
  parameters: {
    msw: {
      handlers: [
        mockFetchPublishedPageBySlugQueryBlocks(
          ok({
            __typename: 'Query',
            resolvePublishedPage: publishedNode(
              'Welcome',
              'default',
              'Default',
            ),
          }),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByTestId('first-node-title')).toHaveTextContent(
        'Welcome',
      )
    })
    expect(canvas.getByTestId('resolved-variant')).toHaveTextContent(
      'v-default',
    )
  },
})

/**
 * Overlapping windows are tie-broken server-side by `order_index desc`. The
 * helper just renders whatever the resolver returns — this story documents
 * that the helper isn't tie-breaking client-side.
 */
export const OverlappingWindows = meta.story({
  args: { slug: '/about' },
  parameters: {
    msw: {
      handlers: [
        mockFetchPublishedPageBySlugQueryBlocks(
          ok({
            __typename: 'Query',
            resolvePublishedPage: publishedNode(
              'A wins by order_index',
              'campaign-a',
              'Campaign A',
              '2026-06-01T00:00:00Z',
              '2026-07-01T00:00:00Z',
            ),
          }),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByTestId('resolved-variant')).toHaveTextContent(
        'v-campaign-a',
      )
    })
  },
})

/**
 * Draft-mode preview with explicit variantId switches the helper to the
 * `resolvePage` query and forwards the auth token.
 */
export const DraftModeVariantId = meta.story({
  args: {
    slug: '/about',
    options: {
      variantId: '00000000-0000-7000-8000-00000000bbbb',
      authToken: 'session-xyz',
    },
  },
  parameters: {
    msw: {
      handlers: [
        mockFetchDraftPageBySlugQueryBlocks(
          assertVarsThenOk(
            (vars) =>
              expect(vars.variantId).toBe(
                '00000000-0000-7000-8000-00000000bbbb',
              ),
            {
              __typename: 'Query',
              resolvePage: pageNode(
                'Christmas DRAFT',
                'christmas',
                'Christmas',
              ),
            },
          ),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByTestId('first-node-title')).toHaveTextContent(
        'Christmas DRAFT',
      )
    })
  },
})

/**
 * Backend returns null (slug not found). Helper resolves to null; wrapper
 * shows the empty state.
 */
export const SlugNotFound = meta.story({
  args: { slug: '/missing' },
  parameters: {
    msw: {
      handlers: [
        mockFetchPublishedPageBySlugQueryBlocks(
          ok({ __typename: 'Query', resolvePublishedPage: null }),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByTestId('status')).toHaveTextContent('No page')
    })
  },
})

/**
 * Backend HTTP error: helper throws → wrapper renders an error placeholder.
 */
export const ServerError = meta.story({
  args: { slug: '/about' },
  parameters: {
    msw: {
      handlers: [
        mockFetchPublishedPageBySlugQueryBlocks(() =>
          HttpResponse.json(
            { errors: [{ message: 'Internal server error' }] },
            { status: 500 },
          ),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByTestId('status').textContent).toMatch(/Error/u)
    })
  },
})

/**
 * Metadata is surfaced from the variant for a future per-type metadata
 * renderer (see plan §8). This story locks in the shape.
 */
export const VariantMetadataExposed = meta.story({
  args: { slug: '/about' },
  parameters: {
    msw: {
      handlers: [
        mockFetchPublishedPageBySlugQueryBlocks(
          ok({
            __typename: 'Query',
            resolvePublishedPage: publishedNode(
              'Welcome',
              'default',
              'Default',
              null,
              null,
              { title: 'About us', ogImage: '/og.png' },
            ),
          }),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByTestId('metadata').textContent).toContain('About us')
    })
    expect(canvas.getByTestId('metadata').textContent).toContain('/og.png')
  },
})

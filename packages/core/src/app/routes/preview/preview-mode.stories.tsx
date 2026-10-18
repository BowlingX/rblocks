'use client'

import { type PropsWithChildren, useState } from 'react'

import { ApolloProvider } from '@apollo/client/react'
import { HttpResponse } from 'msw'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { useLocation } from 'react-router'
import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import type { ComponentRegistry } from '#cms'

import preview from '#.storybook/preview'
import {
  WorkspaceConfigProvider,
  type WorkspaceConfigValue,
} from '#app/workspace-config.jsx'
import { resolveActionFrom } from '#cms/__tests__/resolver-helpers.js'
import {
  ProductComponent,
  productSchema,
} from '#cms/__tests__/static-render-fixtures.jsx'
import { createStoryApolloClient } from '#cms/apollo/apollo.story-fixtures.js'
import {
  mockFetchDocumentTreeNodeQueryBlocks,
  mockFetchDocumentVariantsQueryBlocks,
  mockFetchPreviewSnapshotQueryBlocks,
} from '#cms/static/__mocks__/msw.js'
import {
  storyComponentRegistry,
  storyDocument,
  storyRegistry,
} from '#editor/stories/dnd.story-fixtures.jsx'
import { Topbar } from '#ui/layout/topbar'
import { Toast, Toaster } from '#ui/toast'

import { PreviewOverlay } from './preview-overlay.js'
import { PreviewShellProvider } from './preview-shell-provider.js'
import {
  PreviewTopbarNav,
  PreviewTopbarSelection,
} from './preview-topbar-controls.js'

const TREE_ID = '4f5b9d68-0000-4000-8000-00000000a001'
const DOC_ID = '4f5b9d68-0000-4000-8000-00000000b001'
const CHRISTMAS_ID = '4f5b9d68-0000-4000-8000-00000000c001'

const treeNodeHandler = mockFetchDocumentTreeNodeQueryBlocks(() =>
  HttpResponse.json({
    data: {
      documentTrees: {
        __typename: 'DocumentTreeConnection' as const,
        nodes: [
          {
            __typename: 'PageNode' as const,
            rowId: TREE_ID,
            parentId: null,
            slug: 'landing',
            slugPath: 'landing',
            orderIndex: 'a0',
            sortPath: 'a0',
            name: 'Landing',
            nodeType: 'document' as const,
            icon: null,
            type: null,
            documentId: DOC_ID,
            defaultVariant: {
              __typename: 'DocumentVariant' as const,
              rowId: DOC_ID,
            },
          },
        ],
      },
    },
  }),
)

const variantsHandler = mockFetchDocumentVariantsQueryBlocks(() =>
  HttpResponse.json({
    data: {
      documentVariants: {
        __typename: 'DocumentVariantConnection' as const,
        nodes: [
          {
            __typename: 'DocumentVariant' as const,
            rowId: DOC_ID,
            documentId: DOC_ID,
            displayName: 'Baseline',
            startAt: null,
            endAt: null,
            orderIndex: 'a0',
            status: 'published' as const,
          },
          {
            __typename: 'DocumentVariant' as const,
            rowId: CHRISTMAS_ID,
            documentId: DOC_ID,
            displayName: 'Christmas',
            startAt: '2031-12-01T00:00:00Z',
            endAt: '2032-01-06T00:00:00Z',
            orderIndex: 'b0',
            status: 'published' as const,
          },
        ],
      },
    },
  }),
)

const snapshotHandler = mockFetchPreviewSnapshotQueryBlocks(({ variables }) =>
  HttpResponse.json({
    data: {
      document: {
        __typename: 'Document' as const,
        rowId: String(variables.documentId),
        resolvedDocument: storyDocument,
      },
    },
  }),
)

const notFoundSnapshotHandler = mockFetchPreviewSnapshotQueryBlocks(() =>
  HttpResponse.json({ data: { document: null } }),
)

const workspaceConfig = {
  schemaRegistry: storyRegistry,
  componentRegistry: storyComponentRegistry,
}

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname}</output>
}

function StoryHarness({
  entry,
  config = workspaceConfig,
  children,
}: PropsWithChildren<{ entry: string; config?: WorkspaceConfigValue }>) {
  const [client] = useState(createStoryApolloClient)
  const [router] = useState(() =>
    createMemoryRouter(
      [
        {
          path: '/documents/:documentTreeId/*',
          element: <PreviewShellProvider>{children}</PreviewShellProvider>,
        },
      ],
      { initialEntries: [entry] },
    ),
  )

  return (
    <ApolloProvider client={client}>
      <WorkspaceConfigProvider value={config}>
        <Toast.Provider>
          <RouterProvider router={router} />
          <Toaster />
        </Toast.Provider>
      </WorkspaceConfigProvider>
    </ApolloProvider>
  )
}

/**
 * Preview mode inside the app shell: topbar controls and the static snapshot
 * overlay, driven by the `/preview` URL and its search params.
 */
const meta = preview.meta({
  title: 'App/Preview',
  parameters: { layout: 'fullscreen' },
  beforeEach({ msw }) {
    msw.use(treeNodeHandler, variantsHandler, snapshotHandler)
  },
})

export const Menubar = meta.story({
  render: () => (
    <StoryHarness entry={`/documents/${TREE_ID}/preview?v=${DOC_ID}`}>
      <Topbar
        menubar={<PreviewTopbarNav />}
        actions={<PreviewTopbarSelection />}
      />
    </StoryHarness>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    expect(canvas.getByRole('button', { name: 'Back' })).toBeVisible()
    expect(canvas.getByRole('button', { name: 'Reload preview' })).toBeVisible()
    expect(
      canvas.getByRole('button', { name: 'Toggle fullscreen' }),
    ).toBeVisible()

    const trigger = await canvas.findByRole('button', {
      name: /Preview settings/u,
    })
    await waitFor(() => {
      expect(trigger).toHaveTextContent('Baseline')
    })
    expect(trigger).toHaveTextContent('Draft')

    await userEvent.click(trigger)
    await userEvent.click(body.getByRole('combobox', { name: 'Selection' }))
    await userEvent.click(
      await body.findByRole('option', { name: 'Simulate Date' }),
    )
    const dateInput = await body.findByLabelText('Simulated date and time')
    await fireEvent.change(dateInput, {
      target: { value: '2031-12-15T12:00' },
    })
    await fireEvent.focusOut(dateInput)

    await waitFor(() =>
      expect(
        body.getByText(
          'The simulated date determines the rendered variant: Christmas',
        ),
      ).toBeVisible(),
    )
    expect(body.queryByRole('combobox', { name: 'Variant' })).toBeNull()
    await userEvent.click(body.getByRole('button', { name: 'Clear' }))
    await waitFor(() => expect(trigger).toHaveTextContent('Baseline'))
    await userEvent.click(body.getByRole('combobox', { name: 'Selection' }))
    await userEvent.click(await body.findByRole('option', { name: 'Specific' }))
    const variantSelect = await body.findByRole('combobox', { name: 'Variant' })
    await userEvent.click(variantSelect)
    const christmas = await body.findByRole('option', { name: /Christmas/u })
    expect(christmas).toHaveTextContent('Dec 1, 2031')
    expect(body.getByRole('option', { name: /Baseline/u })).toHaveTextContent(
      'Active',
    )
    await userEvent.click(christmas)
    await waitFor(() => {
      expect(
        canvas.getByRole('button', { name: /Preview settings/u }),
      ).toHaveTextContent('Christmas')
    })
  },
})

function waitForFrameText(...texts: string[]) {
  return waitFor(
    () => {
      const iframe = document.querySelector('iframe')
      const content = iframe?.contentDocument?.body.textContent ?? ''
      for (const text of texts) expect(content).toContain(text)
      return iframe!
    },
    { timeout: 10_000 },
  )
}

export const Overlay = meta.story({
  render: () => (
    <StoryHarness
      entry={`/documents/${TREE_ID}/preview?v=${DOC_ID}&viewport=mobile`}
    >
      <PreviewOverlay />
      <LocationProbe />
    </StoryHarness>
  ),
  play: async () => {
    const iframe = await waitForFrameText('Preview banner', 'Preview card')

    expect(iframe.contentDocument?.querySelector('.tiptap')).toBeNull()
    expect(Math.round(iframe.getBoundingClientRect().width)).toBe(375)

    await waitFor(
      () => {
        expect(
          document.querySelector('[data-blocks-preview-frame] [data-ready]'),
        ).not.toBeNull()
      },
      { timeout: 10_000 },
    )

    await userEvent.keyboard('{Escape}')
    await waitFor(() => {
      const probe = within(document.body).getByTestId('location')
      expect(probe).not.toHaveTextContent('/preview')
    })
  },
})

export const NotFound = meta.story({
  beforeEach({ msw }) {
    msw.use(treeNodeHandler, variantsHandler, notFoundSnapshotHandler)
  },
  render: () => (
    <StoryHarness entry={`/documents/${TREE_ID}/preview?v=${DOC_ID}`}>
      <PreviewOverlay />
    </StoryHarness>
  ),
  play: async () => {
    const body = within(document.body)
    await body.findByText('Nothing to preview')
    expect(body.getByRole('button', { name: 'Exit preview' })).toBeVisible()
  },
})

const liveSnapshotHandler = mockFetchPreviewSnapshotQueryBlocks(
  ({ variables }) =>
    HttpResponse.json({
      data: {
        document: {
          __typename: 'Document' as const,
          rowId: String(variables.documentId),
          resolvedDocument:
            variables.published === false
              ? storyDocument
              : {
                  root: [
                    {
                      id: 'n1',
                      type: 'banner',
                      props: { text: 'Live banner' },
                      children: [],
                    },
                  ],
                },
        },
      },
    }),
)

/** The live source omits the variant and renders the published snapshot. */
export const Live = meta.story({
  beforeEach({ msw }) {
    msw.use(liveSnapshotHandler)
  },
  render: () => (
    <StoryHarness
      entry={`/documents/${TREE_ID}/preview?v=${DOC_ID}&source=live`}
    >
      <Topbar actions={<PreviewTopbarSelection />} />
      <PreviewOverlay />
    </StoryHarness>
  ),
  play: async ({ canvasElement }) => {
    await waitForFrameText('Live banner')
    const trigger = within(canvasElement).getByRole('button', {
      name: /Preview settings/u,
    })
    expect(trigger).toHaveTextContent('Live')
  },
})

const noLiveSnapshotHandler = mockFetchPreviewSnapshotQueryBlocks(
  ({ variables }) =>
    HttpResponse.json({
      data: {
        document: {
          __typename: 'Document' as const,
          rowId: String(variables.documentId),
          resolvedDocument: null,
        },
      },
    }),
)

function emptySnapshotStory(search: string, message: string) {
  return {
    beforeEach({
      msw,
    }: {
      msw: { use: (handler: typeof noLiveSnapshotHandler) => void }
    }) {
      msw.use(noLiveSnapshotHandler)
    },
    render: () => (
      <StoryHarness
        entry={`/documents/${TREE_ID}/preview?v=${DOC_ID}&${search}`}
      >
        <PreviewOverlay />
      </StoryHarness>
    ),
    play: async () => {
      const body = within(document.body)
      await body.findByText(message)
      expect(body.getByRole('button', { name: 'Exit preview' })).toBeVisible()
    },
  }
}

export const LiveNotPublished = meta.story(
  emptySnapshotStory('source=live', 'Nothing is published yet'),
)

/** A simulated date at which no variant is scheduled. */
export const DateWithoutVariant = meta.story(
  emptySnapshotStory('at=2031-12-15T12:00:00.000Z', 'No variant at this time'),
)

const resolveSpy = fn(
  resolveActionFrom({
    products: async (inputs) =>
      inputs.map(() => ({ price: 7, currency: 'EUR' })),
  }),
)

const productRegistry = { ...storyRegistry, product: productSchema }
const productComponentRegistry: ComponentRegistry<typeof productRegistry> = {
  ...storyComponentRegistry,
  product: { schema: productSchema, component: ProductComponent },
}
const reloadWorkspaceConfig: WorkspaceConfigValue = {
  schemaRegistry: productRegistry,
  componentRegistry: productComponentRegistry,
  resolve: resolveSpy,
}
const PRODUCT_NODE = {
  id: 'n4',
  type: 'product',
  props: { name: 'Lamp', details: { sku: 'SKU-1' } },
  children: [],
}

let reloadSnapshotRequests = 0
const reloadSnapshotHandler = mockFetchPreviewSnapshotQueryBlocks(
  ({ variables }) => {
    reloadSnapshotRequests += 1
    return HttpResponse.json({
      data: {
        document: {
          __typename: 'Document' as const,
          rowId: String(variables.documentId),
          resolvedDocument: {
            root: [
              {
                id: 'n1',
                type: 'banner',
                props: { text: `Preview banner #${reloadSnapshotRequests}` },
                children: [],
              },
              PRODUCT_NODE,
            ],
          },
        },
      },
    })
  },
)

/** Reload refetches the snapshot and resolves external data exactly once more. */
export const Reload = meta.story({
  beforeEach({ msw }) {
    reloadSnapshotRequests = 0
    resolveSpy.mockClear()
    msw.use(reloadSnapshotHandler)
  },
  render: () => (
    <StoryHarness
      entry={`/documents/${TREE_ID}/preview?v=${DOC_ID}`}
      config={reloadWorkspaceConfig}
    >
      <Topbar menubar={<PreviewTopbarNav />} />
      <PreviewOverlay />
    </StoryHarness>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitForFrameText('Preview banner #1', '7 EUR')
    expect(resolveSpy).toHaveBeenCalledTimes(1)

    await userEvent.click(
      canvas.getByRole('button', { name: 'Reload preview' }),
    )
    await waitForFrameText('Preview banner #2', '7 EUR')
    expect(resolveSpy).toHaveBeenCalledTimes(2)
  },
})

const slowWorkspaceConfig: WorkspaceConfigValue = {
  schemaRegistry: productRegistry,
  componentRegistry: productComponentRegistry,
  resolve: resolveActionFrom({
    products: async (inputs) => {
      await new Promise((resolve) => setTimeout(resolve, 300))
      return inputs.map(() => ({ price: 7, currency: 'EUR' }))
    },
  }),
}

const sourceSnapshotHandler = mockFetchPreviewSnapshotQueryBlocks(
  ({ variables }) =>
    HttpResponse.json({
      data: {
        document: {
          __typename: 'Document' as const,
          rowId: String(variables.documentId),
          resolvedDocument: {
            root: [
              {
                id: 'n1',
                type: 'banner',
                props: {
                  text: `${variables.published === false ? 'Draft' : 'Live'} banner`,
                },
                children: [],
              },
              PRODUCT_NODE,
            ],
          },
        },
      },
    }),
)

function frameState() {
  const area = document.querySelector('[data-blocks-preview-frame]')
  return {
    ready: area?.querySelector('[data-ready]') != null,
    loading: area?.querySelector('[data-loading]') != null,
    text: document.querySelector('iframe')?.contentDocument?.body.textContent,
  }
}

type FrameState = ReturnType<typeof frameState>

function arrivedAt(state: FrameState, text: string) {
  return state.ready && Boolean(state.text?.includes(text))
}

function violationsOf(state: FrameState) {
  const violations: string[] = []
  if (state.ready) violations.push('revealed stale content')
  if (!state.loading) violations.push('skeleton missing')
  return violations
}

function watchSwitchUntil(text: string) {
  const violations = new Set<string>()
  let switching = false
  return waitFor(
    () => {
      const state = frameState()
      switching ||= !state.ready
      expect(switching).toBe(true)
      if (!arrivedAt(state, text)) {
        for (const violation of violationsOf(state)) violations.add(violation)
        throw new Error(`Waiting for "${text}"`)
      }
      return [...violations]
    },
    { timeout: 10_000 },
  )
}

async function switchSource(
  canvasElement: HTMLElement,
  name: 'Draft' | 'Live',
  text: string,
) {
  const body = within(document.body)
  if (!body.queryByRole('radiogroup', { name: 'Source' })) {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: /Preview settings/u }),
    )
  }
  const sources = await body.findByRole('radiogroup', { name: 'Source' })
  const option = within(sources).getByText(name)
  await waitFor(() => {
    expect(getComputedStyle(option).pointerEvents).not.toBe('none')
  })
  const settled = watchSwitchUntil(text)
  await userEvent.click(option)
  expect(await settled).toEqual([])
}

/**
 * Switching the source keeps the skeleton until the other snapshot has
 * resolved its external data; the previous content is never re-revealed.
 */
export const SourceSwitch = meta.story({
  beforeEach({ msw }) {
    msw.use(sourceSnapshotHandler)
  },
  render: () => (
    <StoryHarness
      entry={`/documents/${TREE_ID}/preview?v=${DOC_ID}`}
      config={slowWorkspaceConfig}
    >
      <Topbar actions={<PreviewTopbarSelection />} />
      <PreviewOverlay />
    </StoryHarness>
  ),
  play: async ({ canvasElement }) => {
    await waitForFrameText('Draft banner', '7 EUR')
    await switchSource(canvasElement, 'Live', 'Live banner')
    await switchSource(canvasElement, 'Draft', 'Draft banner')
  },
})

let productSchemaUnavailable = true
const flakyComponentRegistry: ComponentRegistry<typeof productRegistry> = {
  ...productComponentRegistry,
  product: {
    component: ProductComponent,
    get schema() {
      if (productSchemaUnavailable) {
        productSchemaUnavailable = false
        throw new Error('product schema unavailable')
      }
      return productSchema
    },
  },
}
const flakyWorkspaceConfig: WorkspaceConfigValue = {
  ...reloadWorkspaceConfig,
  componentRegistry: flakyComponentRegistry,
}

/** Retry after a failed render prepares again, even when the refetched snapshot is unchanged. */
export const RetryAfterRenderError = meta.story({
  beforeEach({ msw }) {
    productSchemaUnavailable = true
    msw.use(sourceSnapshotHandler)
  },
  render: () => (
    <StoryHarness
      entry={`/documents/${TREE_ID}/preview?v=${DOC_ID}`}
      config={flakyWorkspaceConfig}
    >
      <PreviewOverlay />
    </StoryHarness>
  ),
  play: async () => {
    const body = within(document.body)
    await userEvent.click(await body.findByRole('button', { name: 'Retry' }))
    await waitForFrameText('Draft banner', '7 EUR')
  },
})

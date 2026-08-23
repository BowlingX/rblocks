'use client'

import { type PropsWithChildren, useState } from 'react'

import { ApolloProvider } from '@apollo/client/react'
import { HttpResponse } from 'msw'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { useLocation } from 'react-router'
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { WorkspaceConfigProvider } from '#app/workspace-config.jsx'
import { createStoryApolloClient } from '#cms/apollo/apollo.story-fixtures.js'
import {
  mockFetchActiveVariantAtQueryBlocks,
  mockFetchDocumentTreeNodeQueryBlocks,
  mockFetchDocumentVariantsQueryBlocks,
  mockFetchPreviewSnapshotQueryBlocks,
} from '#cms/static/__mocks__/msw.js'
import {
  storyComponentRegistry,
  storyRegistry,
} from '#editor/stories/dnd.story-fixtures.jsx'
import { Topbar } from '#ui/layout/topbar'

import { PreviewOverlay } from './preview-overlay.js'
import { PreviewShellProvider } from './preview-shell-provider.js'
import {
  PreviewTopbarNav,
  PreviewTopbarSelection,
} from './preview-topbar-controls.js'

const TREE_ID = '4f5b9d68-0000-4000-8000-00000000a001'
const DOC_ID = '4f5b9d68-0000-4000-8000-00000000b001'
const CHRISTMAS_ID = '4f5b9d68-0000-4000-8000-00000000c001'

const SNAPSHOT = {
  root: [
    {
      id: 'n1',
      type: 'banner',
      props: { text: 'Preview banner' },
      children: [],
    },
    {
      id: 'n2',
      type: 'section',
      props: { title: 'Preview section' },
      children: [
        {
          id: 'n2:content',
          type: '$slot',
          slotName: 'content',
          props: {},
          children: [
            {
              id: 'n3',
              type: 'card',
              props: { label: 'Preview card' },
              children: [],
            },
          ],
        },
      ],
    },
  ],
}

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
        resolvedDocument: SNAPSHOT,
      },
    },
  }),
)

const notFoundSnapshotHandler = mockFetchPreviewSnapshotQueryBlocks(() =>
  HttpResponse.json({ data: { document: null } }),
)

const activeVariantHandler = mockFetchActiveVariantAtQueryBlocks(
  ({ variables }) => {
    const at = variables.at ? new Date(String(variables.at)) : new Date()
    const inWindow =
      at >= new Date('2031-12-01T00:00:00Z') &&
      at < new Date('2032-01-06T00:00:00Z')
    return HttpResponse.json({
      data: {
        resolveActiveVariant: {
          __typename: 'DocumentVariant' as const,
          rowId: inWindow ? CHRISTMAS_ID : DOC_ID,
        },
      },
    })
  },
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
  children,
}: PropsWithChildren<{ entry: string }>) {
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
      <WorkspaceConfigProvider value={workspaceConfig}>
        <RouterProvider router={router} />
      </WorkspaceConfigProvider>
    </ApolloProvider>
  )
}

/**
 * Preview mode inside the app shell: the topbar controls cluster and the
 * overlay that renders a static snapshot of the document at the selected
 * viewport, driven by the `/preview` URL and its search params.
 */
const meta = preview.meta({
  title: 'App/Preview',
  parameters: { layout: 'fullscreen' },
  beforeEach({ msw }) {
    msw.use(
      treeNodeHandler,
      variantsHandler,
      snapshotHandler,
      activeVariantHandler,
    )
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

    const variantTrigger = await canvas.findByRole('button', {
      name: /Variant:/u,
    })
    await waitFor(() => {
      expect(variantTrigger).toHaveTextContent('Baseline')
    })

    const dateInput = canvas.getByLabelText('Simulated date')
    await fireEvent.change(dateInput, {
      target: { value: '2031-12-15T12:00' },
    })
    await fireEvent.focusOut(dateInput)

    await userEvent.click(variantTrigger)
    const christmas = await body.findByRole('menuitem', { name: /Christmas/u })
    await waitFor(() => {
      expect(christmas).toHaveTextContent('Active')
    })
    await userEvent.click(christmas)

    await waitFor(() => {
      expect(
        canvas.getByRole('button', { name: /Variant:/u }),
      ).toHaveTextContent('Christmas')
    })
  },
})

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
    const iframe = await waitFor(
      () => {
        const element = document.querySelector('iframe')
        expect(element).not.toBeNull()
        return element!
      },
      { timeout: 10_000 },
    )
    await waitFor(
      () => {
        expect(iframe.contentDocument?.body.textContent).toContain(
          'Preview banner',
        )
        expect(iframe.contentDocument?.body.textContent).toContain(
          'Preview card',
        )
      },
      { timeout: 10_000 },
    )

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
    msw.use(
      treeNodeHandler,
      variantsHandler,
      notFoundSnapshotHandler,
      activeVariantHandler,
    )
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

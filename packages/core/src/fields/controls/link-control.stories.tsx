import { type ReactNode, useMemo, useState } from 'react'

import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { HttpResponse } from 'msw'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import { createPageDocument, type ComponentRegistry } from '#cms'
import {
  DocumentTreeNodeType,
  type FetchSubtreeQuery,
  mockFetchSubtreeQueryBlocks,
} from '#cms/static/__mocks__/msw.js'
import { ComponentPropsForm, useEditorStore } from '#editor'
import { link } from '#fields'
import { defineComponent, field } from '#schema'

import type { LinkFieldValue } from '../link/types.js'

import { LinkControl } from './link-control.js'
import { LinkListControl } from './link-list-control.js'

const HOME_DOCUMENT_ID = '11111111-1111-4111-8111-111111111111'
const WIDGETS_DOCUMENT_ID = '22222222-2222-4222-8222-222222222222'
const MISSING_DOCUMENT_ID = '33333333-3333-4333-8333-333333333333'

type MockTreeRow = NonNullable<
  NonNullable<FetchSubtreeQuery['fetchSubtree']>['nodes'][number]
>

const treeRows: MockTreeRow[] = [
  {
    __typename: 'PageNode',
    rowId: 'row-home',
    parentId: null,
    slug: 'home',
    orderIndex: 'a0',
    sortPath: 'a0',
    name: 'Home',
    nodeType: DocumentTreeNodeType.Document,
    slugPath: 'home',
    type: null,
    documentId: HOME_DOCUMENT_ID,
  },
  {
    __typename: 'DocumentFolder',
    rowId: 'row-products',
    parentId: null,
    slug: null,
    orderIndex: 'a1',
    sortPath: 'a1',
    name: 'Products',
    nodeType: DocumentTreeNodeType.Folder,
  },
  {
    __typename: 'PageNode',
    rowId: 'row-widgets',
    parentId: 'row-products',
    slug: 'widgets',
    orderIndex: 'a0',
    sortPath: 'a1.a0',
    name: 'Widgets',
    nodeType: DocumentTreeNodeType.Document,
    slugPath: 'products/widgets',
    type: null,
    documentId: WIDGETS_DOCUMENT_ID,
  },
]

const treeHandlers = [
  mockFetchSubtreeQueryBlocks(() =>
    HttpResponse.json({ data: { fetchSubtree: { nodes: treeRows } } }),
  ),
]

function StoryApolloProvider({ children }: { children: ReactNode }) {
  const client = useMemo(
    () =>
      new ApolloClient({
        link: new HttpLink({ uri: '/api/graphql' }),
        cache: new InMemoryCache({
          possibleTypes: { DocumentTree: ['DocumentFolder', 'PageNode'] },
          typePolicies: {
            DocumentFolder: { keyFields: ['rowId'] },
            PageNode: { keyFields: ['rowId'] },
          },
        }),
      }),
    [],
  )
  return <ApolloProvider client={client}>{children}</ApolloProvider>
}

/**
 * Built-in document link controls: a tree select over the document tree that
 * stores `{ $link: true, id, slugPath }` per selected document.
 */
const meta = preview.meta({
  title: 'Fields/Link',
  parameters: {
    layout: 'padded',
    msw: { handlers: treeHandlers },
  },
})

function SingleHarness({ initial }: { initial?: LinkFieldValue | null }) {
  const [value, setValue] = useState<LinkFieldValue | null>(initial ?? null)
  return (
    <StoryApolloProvider>
      <div style={{ width: 360 }}>
        <LinkControl
          id="link"
          value={value}
          onChange={setValue}
          onFocus={() => {}}
          onBlur={() => {}}
        />
        <p data-testid="value">{JSON.stringify(value)}</p>
      </div>
    </StoryApolloProvider>
  )
}

/**
 * Picking a document stores its id and slug path; folders are not selectable.
 */
export const Single = meta.story({
  render: () => <SingleHarness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    const trigger = await canvas.findByRole('button', {
      name: /select a document/iu,
    })
    await waitFor(() => {
      expect(trigger).toBeEnabled()
    })
    await userEvent.click(trigger)
    await waitFor(() => {
      expect(body.getByRole('tree')).toBeInTheDocument()
    })

    // Clicking a folder toggles its expansion instead of selecting or
    // closing the popover.
    await userEvent.click(body.getByRole('treeitem', { name: /products/iu }))
    expect(body.getByRole('tree')).toBeInTheDocument()
    expect(canvas.getByTestId('value')).toHaveTextContent('null')
    await waitFor(() => {
      expect(body.queryByRole('treeitem', { name: /widgets/iu })).toBeNull()
    })
    expect(
      body.getByRole('treeitem', { name: /products/iu }),
    ).not.toHaveAttribute('aria-selected', 'true')

    await userEvent.click(body.getByRole('treeitem', { name: /products/iu }))
    await userEvent.click(
      await body.findByRole('treeitem', { name: /widgets/iu }),
    )
    await waitFor(() => {
      expect(body.queryByRole('tree')).toBeNull()
    })
    await waitFor(() => {
      expect(canvas.getByTestId('value')).toHaveTextContent(
        JSON.stringify({
          $link: true,
          id: WIDGETS_DOCUMENT_ID,
          slugPath: 'products/widgets',
        }),
      )
    })
    expect(canvas.getByText('Widgets')).toBeInTheDocument()
  },
})

/**
 * A stored link whose document no longer exists keeps its value and shows the
 * last known slug path as missing; clearing removes it.
 */
export const SingleMissingDocument = meta.story({
  render: () => (
    <SingleHarness
      initial={{
        $link: true,
        id: MISSING_DOCUMENT_ID,
        slugPath: 'archive/old-page',
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      expect(canvas.getByText('archive/old-page (missing)')).toBeInTheDocument()
    })

    await userEvent.click(canvas.getByRole('button', { name: /clear/iu }))
    await waitFor(() => {
      expect(canvas.getByTestId('value')).toHaveTextContent('null')
    })
  },
})

function MultiHarness({ initial }: { initial?: LinkFieldValue[] }) {
  const [value, setValue] = useState<LinkFieldValue[]>(initial ?? [])
  return (
    <StoryApolloProvider>
      <div style={{ width: 360 }}>
        <LinkListControl
          id="links"
          value={value}
          onChange={setValue}
          onFocus={() => {}}
          onBlur={() => {}}
        />
        <p data-testid="value">
          {JSON.stringify(value.map((v) => v.slugPath))}
        </p>
      </div>
    </StoryApolloProvider>
  )
}

/**
 * Multiselect toggles documents independently (no folder cascade) and keeps
 * unresolvable ids as removable chips.
 */
export const Multi = meta.story({
  render: () => (
    <MultiHarness
      initial={[
        { $link: true, id: MISSING_DOCUMENT_ID, slugPath: 'archive/old-page' },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() => {
      expect(canvas.getByText('archive/old-page (missing)')).toBeInTheDocument()
    })

    await userEvent.click(
      await canvas.findByRole('button', { name: /select documents/iu }),
    )
    await waitFor(() => {
      expect(body.getByRole('tree')).toBeInTheDocument()
    })

    // Folder rows carry no checkbox; document rows toggle independently.
    expect(body.queryByRole('checkbox', { name: 'Products' })).toBeNull()
    await userEvent.click(await body.findByRole('checkbox', { name: 'Home' }))
    await userEvent.click(body.getByRole('checkbox', { name: 'Widgets' }))

    await waitFor(() => {
      expect(canvas.getByTestId('value')).toHaveTextContent(
        JSON.stringify(['archive/old-page', 'home', 'products/widgets']),
      )
    })

    await userEvent.click(
      canvas.getByRole('button', { name: /remove archive\/old-page/iu }),
    )
    await waitFor(() => {
      expect(canvas.getByTestId('value')).toHaveTextContent(
        JSON.stringify(['home', 'products/widgets']),
      )
    })
  },
})

const linkComponentSchema = defineComponent({
  type: 'linkComponent',
  props: field.object({
    page: link({ label: 'Page link' }),
    pages: link({ multiple: true, label: 'Related pages' }),
  }),
})

const linkRegistry = { linkComponent: linkComponentSchema } as const

const DummyComponent = () => null

const linkComponentRegistry: ComponentRegistry<typeof linkRegistry> = {
  linkComponent: { schema: linkComponentSchema, component: DummyComponent },
}

let propsFormState: {
  doc: ReturnType<typeof createPageDocument>
  nodeId: string
}

/**
 * Full editor flow: the built-in controls reach `ComponentPropsForm` without
 * any consumer setup, and selections land in the Yjs document — the single
 * value as a map, the multi value as a keyed list container.
 */
export const PropsFormEndToEnd = meta.story({
  render: () => {
    const ydoc = new Y.Doc()
    const doc = createPageDocument({ ydoc, registry: linkRegistry })
    const nodeId = doc.addNode('root', 'linkComponent', {})
    propsFormState = { doc, nodeId }

    useEditorStore.setState({ selectedNodeId: nodeId })

    return (
      <StoryApolloProvider>
        <ComponentPropsForm doc={doc} registry={linkComponentRegistry} />
      </StoryApolloProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    const readProps = () =>
      propsFormState.doc
        .getNode(propsFormState.nodeId)
        ?.props?.toJSON() as Record<string, unknown>

    await waitFor(() => {
      expect(canvas.getByText('Page link')).toBeInTheDocument()
    })
    expect(readProps()).toMatchObject({ page: null, pages: [] })

    const singleTrigger = canvas.getByRole('button', {
      name: /select a document/iu,
    })
    await waitFor(() => {
      expect(singleTrigger).toBeEnabled()
    })
    await userEvent.click(singleTrigger)
    await userEvent.click(
      await body.findByRole('treeitem', { name: /widgets/iu }),
    )
    await waitFor(
      () => {
        expect(readProps()['page']).toEqual({
          $link: true,
          id: WIDGETS_DOCUMENT_ID,
          slugPath: 'products/widgets',
        })
      },
      { timeout: 3000 },
    )
    // The closing popover restores focus asynchronously; opening the next
    // picker before that would get dismissed by the focus move.
    await waitFor(() => {
      expect(singleTrigger).toHaveFocus()
    })

    const multiTrigger = canvas.getByRole('button', {
      name: /select documents/iu,
    })
    await waitFor(() => {
      expect(multiTrigger).toBeEnabled()
    })
    await userEvent.click(multiTrigger)
    await waitFor(() => {
      expect(body.getByRole('tree')).toBeInTheDocument()
    })
    await userEvent.click(
      await body.findByRole('checkbox', { name: 'Home' }, { timeout: 3000 }),
    )
    await userEvent.click(body.getByRole('checkbox', { name: 'Widgets' }))

    await waitFor(
      () => {
        const pages = readProps()['pages'] as Array<Record<string, unknown>>
        expect(pages.map((p) => p['slugPath'])).toEqual([
          'home',
          'products/widgets',
        ])
        expect(pages.every((p) => p['$link'] === true)).toBe(true)
      },
      { timeout: 3000 },
    )

    // Removing a chip goes through the same Yjs list container.
    await userEvent.keyboard('{Escape}')
    await userEvent.click(canvas.getByRole('button', { name: /remove home/iu }))
    await waitFor(
      () => {
        const pages = readProps()['pages'] as Array<Record<string, unknown>>
        expect(pages.map((p) => p['slugPath'])).toEqual(['products/widgets'])
      },
      { timeout: 3000 },
    )
  },
})

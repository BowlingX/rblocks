import type { ReactNode } from 'react'

import type { ResultOf } from '@graphql-typed-document-node/core'

import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { SocketReconnectedContext } from '#cms/apollo/socket-reconnected.js'
import {
  FetchDocumentTreeNodeQuery,
  FetchSubtreeQuery,
} from '#cms/document-tree/operations.js'
import {
  VARIANT_DOCUMENT_ID as DOC,
  makeVariant,
} from '#cms/document-variants/__tests__/variant-fixtures.js'
import { FetchDocumentVariantsQuery } from '#cms/document-variants/operations.js'
import {
  createHarness,
  flush,
} from '#cms/symbol-tree/__tests__/apollo-harness.jsx'

import {
  type DocumentTargetRequest,
  useDocumentTarget,
} from './use-document-target.js'

const ROW = '00000000-0000-0000-0000-00000000bbbb'
const OTHER_ROW = '00000000-0000-0000-0000-00000000cccc'
const FOLDER = '00000000-0000-0000-0000-00000000dddd'

function pageNode(rowId: string, parentId: string | null = null) {
  return {
    __typename: 'PageNode',
    rowId,
    parentId,
    slug: 'home',
    orderIndex: 'a0',
    sortPath: 'a0',
    name: 'Home',
    nodeType: 'page',
    icon: null,
    slugPath: 'home',
    type: 'page',
    documentId: DOC,
    defaultVariant: { __typename: 'DocumentVariant', rowId: 'a' },
  }
}

function nodeMock(rowId: string, nodes: unknown[], delay?: number) {
  return {
    request: { query: FetchDocumentTreeNodeQuery, variables: { rowId } },
    result: {
      data: {
        documentTrees: { __typename: 'DocumentTreesConnection', nodes },
      },
    },
    ...(delay === undefined ? {} : { delay }),
  }
}

function nodeErrorMock(rowId: string) {
  return {
    request: { query: FetchDocumentTreeNodeQuery, variables: { rowId } },
    error: new Error('offline'),
  }
}

const variantsMock = {
  request: {
    query: FetchDocumentVariantsQuery,
    variables: { documentId: DOC },
  },
  result: {
    data: {
      documentVariants: {
        __typename: 'DocumentVariantsConnection',
        nodes: [
          makeVariant({ rowId: 'a', orderIndex: 'a0' }),
          makeVariant({ rowId: 'b', orderIndex: 'm0' }),
        ],
      },
    },
  },
}

const openTarget = {
  treeRowId: ROW,
  kind: 'document',
  documentId: DOC,
  variantId: 'a',
} as const

function request(
  treeRowId: string | null,
  variantId: string | null = null,
): DocumentTargetRequest {
  return { treeRowId, kind: treeRowId ? 'document' : null, variantId }
}

function renderTarget(
  mocks: Parameters<typeof createHarness>[0],
  initial: DocumentTargetRequest = request(ROW),
) {
  const harness = createHarness(mocks)
  const reconnectListeners = new Set<() => void>()
  const subscribe = (listener: () => void) => {
    reconnectListeners.add(listener)
    return () => reconnectListeners.delete(listener)
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <harness.wrapper>
      <SocketReconnectedContext value={subscribe}>
        {children}
      </SocketReconnectedContext>
    </harness.wrapper>
  )
  const rendered = renderHook(
    (props: DocumentTargetRequest) => useDocumentTarget(props),
    { wrapper, initialProps: initial },
  )
  const reconnect = () =>
    act(() => {
      for (const listener of reconnectListeners) listener()
    })
  return { ...rendered, harness, reconnect }
}

function simulateChange(
  harness: ReturnType<typeof createHarness>,
  event: string,
  id: string,
) {
  harness.subscriptionLink.simulateResult({
    result: {
      data: {
        documentTreeChanged: {
          __typename: 'DocumentTreeChangedPayload',
          event,
          id,
          row: null,
        },
      },
    },
  })
}

function simulateDelete(harness: ReturnType<typeof createHarness>, id: string) {
  simulateChange(harness, 'delete', id)
}

function seedTree(harness: ReturnType<typeof createHarness>) {
  harness.client.writeQuery({
    query: FetchSubtreeQuery,
    variables: { rootId: null },
    data: {
      subtree: {
        __typename: 'DocumentTreeConnection',
        nodes: [
          { ...pageNode(FOLDER), __typename: 'DocumentFolder' },
          pageNode(ROW, FOLDER),
          pageNode(OTHER_ROW),
        ],
      },
    } as ResultOf<typeof FetchSubtreeQuery>,
  })
}

describe('useDocumentTarget', () => {
  it('stays idle without a request', () => {
    const { result } = renderTarget([], request(null))
    expect(result.current).toEqual({
      status: 'idle',
      target: null,
      error: undefined,
      removed: false,
    })
  })

  it('loads, then opens the default variant of the node', async () => {
    const { result } = renderTarget([
      nodeMock(ROW, [pageNode(ROW)]),
      variantsMock,
    ])
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('open'))
    expect(result.current.target).toEqual(openTarget)
  })

  it('opens a requested variant once the variant list confirms it', async () => {
    const { result } = renderTarget(
      [nodeMock(ROW, [pageNode(ROW)]), variantsMock],
      request(ROW, 'b'),
    )
    await waitFor(() => expect(result.current.target?.variantId).toBe('b'))
  })

  it('falls back to the default for a variant the document does not have', async () => {
    const { result } = renderTarget(
      [nodeMock(ROW, [pageNode(ROW)]), variantsMock],
      request(ROW, 'gone'),
    )
    await waitFor(() => expect(result.current.target?.variantId).toBe('a'))
  })

  it('reports a node that does not exist as missing', async () => {
    const { result } = renderTarget([nodeMock(ROW, [])])
    await waitFor(() => expect(result.current.status).toBe('missing'))
    expect(result.current.target).toBeNull()
  })

  it('reports a failed node query with nothing to hold as an error', async () => {
    const { result } = renderTarget([nodeErrorMock(ROW)])
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error?.message).toBe('offline')
  })

  it('holds the previous target while a newly requested node loads', async () => {
    const { result, rerender } = renderTarget([
      nodeMock(ROW, [pageNode(ROW)]),
      variantsMock,
      nodeErrorMock(OTHER_ROW),
    ])
    await waitFor(() => expect(result.current.status).toBe('open'))

    rerender(request(OTHER_ROW))
    expect(result.current).toMatchObject({
      status: 'loading',
      target: openTarget,
    })
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.target).toBeNull()
  })

  it('holds the open target through a failed refetch of its own node', async () => {
    const { result, reconnect } = renderTarget([
      nodeMock(ROW, [pageNode(ROW)]),
      variantsMock,
      nodeErrorMock(ROW),
    ])
    await waitFor(() => expect(result.current.status).toBe('open'))

    reconnect()
    await waitFor(() => expect(result.current.error).toBeDefined())
    expect(result.current).toMatchObject({
      status: 'open',
      target: openTarget,
    })
  })

  it('reports a live delete of the node', async () => {
    const { result, harness } = renderTarget([
      nodeMock(ROW, [pageNode(ROW, FOLDER)]),
      variantsMock,
    ])
    seedTree(harness)
    await waitFor(() => expect(result.current.status).toBe('open'))

    simulateDelete(harness, OTHER_ROW)
    await flush()
    expect(result.current.removed).toBe(false)

    simulateDelete(harness, ROW)
    await waitFor(() => expect(result.current.removed).toBe(true))
  })

  it('reports a live delete of an ancestor of the node', async () => {
    const { result, harness } = renderTarget([
      nodeMock(ROW, [pageNode(ROW, FOLDER)]),
      variantsMock,
    ])
    seedTree(harness)
    await waitFor(() => expect(result.current.status).toBe('open'))

    simulateDelete(harness, FOLDER)
    await waitFor(() => expect(result.current.removed).toBe(true))
  })

  it('reports each live delete once, until the node shows again or another is asked for', async () => {
    const { result, harness, rerender } = renderTarget([
      nodeMock(ROW, [pageNode(ROW, FOLDER)]),
      nodeMock(OTHER_ROW, [pageNode(OTHER_ROW)]),
      variantsMock,
    ])
    seedTree(harness)
    await waitFor(() => expect(result.current.status).toBe('open'))

    simulateDelete(harness, ROW)
    await waitFor(() => expect(result.current.removed).toBe(true))
    simulateChange(harness, 'create', ROW)
    await waitFor(() => expect(result.current.removed).toBe(false))
    simulateDelete(harness, ROW)
    await waitFor(() => expect(result.current.removed).toBe(true))

    rerender(request(OTHER_ROW))
    expect(result.current.removed).toBe(false)
    rerender(request(ROW))
    expect(result.current.removed).toBe(false)
  })
})

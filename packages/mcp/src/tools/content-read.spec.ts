import type { Client } from '@modelcontextprotocol/client'
import type { SchemaRegistry } from '@rblocks/core/cms'

import { ErrorCode } from '@rblocks/core/errors'
import { logger } from '@rblocks/core/logger'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import {
  backendToken,
  connectClient,
  GRAPHQL_ENDPOINT,
  ROUTE_OPTIONS,
} from '#__fixtures__/handler.js'
import { stubVerifier } from '#auth/__fixtures__/verifier.js'
import {
  DraftDocumentQuery,
  DraftSymbolQuery,
  FindDocumentsQuery,
  FindSymbolsQuery,
  ResolveSymbolQuery,
} from '#graphql/operations.js'
import { createMcpRouteHandler } from '#handler.js'
import { MCP_REQUIRED_SCOPES } from '#scopes.js'

import type { FindDocumentsInput, GetDocumentInput } from './content-read.js'

import { aboutPageRow, noPageRow } from './__fixtures__/rows.js'
import { STAMPS } from './__fixtures__/stamps.js'
import {
  answer,
  failure,
  type RecordingFetch,
  recordingFetch,
} from './__fixtures__/tool-harness.js'

const TOKEN = 'valid-token'

const schemaRegistry: SchemaRegistry = {
  hero: {
    type: 'hero',
    props: z.object({ title: z.string() }),
    externalFields: [],
  },
}

const verifier = stubVerifier({ [TOKEN]: MCP_REQUIRED_SCOPES })

let gql: RecordingFetch

function connect() {
  return connectClient(
    createMcpRouteHandler({
      schemaRegistry,
      ...ROUTE_OPTIONS,
      verifier,
      fetchFn: gql.fetchFn,
    }),
    TOKEN,
  )
}

function findDocuments(client: Client, args: FindDocumentsInput) {
  return client.callTool({ name: 'find_documents', arguments: args })
}

function getDocument(client: Client, args: GetDocumentInput) {
  return client.callTool({ name: 'get_document', arguments: args })
}

beforeEach(() => {
  gql = recordingFetch()
})

it('content read tools: queries GraphQL as the caller, with the backend token theirs was exchanged for', async () => {
  gql.queue(
    answer(FindDocumentsQuery, {
      findDocuments: {
        nodes: [{ rowId: 'r1', name: 'About', ...STAMPS }],
      },
    }),
  )
  const client = await connect()

  const result = await findDocuments(client, { query: 'about' })

  expect(gql.sent).toHaveLength(1)
  expect(gql.sent[0]!.url).toBe(GRAPHQL_ENDPOINT)
  expect(gql.sent[0]!.authorization).toBe(`DPoP ${backendToken(TOKEN)}`)
  expect(result.structuredContent).toEqual({
    results: [{ rowId: 'r1', name: 'About', ...STAMPS }],
  })
  await client.close()
})

it('content read tools: routes kind to the matching tree search', async () => {
  gql.queue(answer(FindSymbolsQuery, { findSymbols: { nodes: [] } }))
  const client = await connect()

  await findDocuments(client, { query: 'footer', kind: 'symbol' })

  expect(gql.sent[0]!.query).toContain('McpFindSymbols')
  await client.close()
})

it('content read tools: lists pages of a type without a query', async () => {
  gql.queue(answer(FindDocumentsQuery, { findDocuments: { nodes: [] } }))
  const client = await connect()

  await findDocuments(client, { type: ['post'] })

  expect(gql.sent[0]!.variables).toMatchObject({ query: '', type: ['post'] })
  await client.close()
})

it('content read tools: reports a missing document rather than returning an empty result', async () => {
  gql.queue(noPageRow())
  const client = await connect()

  const result = await getDocument(client, { rowId: 'missing' })

  expect(result.isError).toBe(true)
  expect(JSON.stringify(result.content)).toContain('find_documents')
  await client.close()
})

it('content read tools: resolves a symbol row against the symbol tree, not the page tree', async () => {
  gql.queue(
    answer(ResolveSymbolQuery, {
      symbolTrees: {
        nodes: [
          {
            __typename: 'Symbol',
            rowId: 'sym-row',
            name: 'Site Header',
            ...STAMPS,
            slugPath: 'site-header',
            documentId: 'sym-doc',
            defaultVariant: null,
            document: null,
          },
        ],
      },
    }),
  )
  const client = await connect()

  const result = await getDocument(client, {
    rowId: 'sym-row',
    kind: 'symbol',
  })

  expect(result.structuredContent).toMatchObject({
    rowId: 'sym-row',
    name: 'Site Header',
    slugPath: 'site-header',
  })
  await client.close()
})

it('content read tools: assembles a symbol from the symbol tree, since it resolves its own refs', async () => {
  gql.queue(
    answer(ResolveSymbolQuery, {
      symbolTrees: {
        nodes: [
          {
            __typename: 'Symbol',
            rowId: 'sym-row',
            name: 'Site Header',
            ...STAMPS,
            slugPath: 'site-header',
            documentId: 'sym-doc',
            defaultVariant: { rowId: 'v1' },
            document: null,
          },
        ],
      },
    }),
    answer(DraftSymbolQuery, {
      symbolTrees: {
        nodes: [
          { resolvedDocument: { root: [] }, inlinedSymbolIds: ['nested'] },
        ],
      },
    }),
  )
  const client = await connect()

  const result = await getDocument(client, {
    rowId: 'sym-row',
    kind: 'symbol',
    assembled: true,
  })

  expect(gql.sent[1]!.query).toContain('McpDraftSymbol')
  expect(result.structuredContent).toMatchObject({
    content: { root: [] },
    inlinedSymbolIds: ['nested'],
  })
  await client.close()
})

it('content read tools: refuses assembled on a template, which carries no resolved content', async () => {
  gql.queue()
  const client = await connect()

  const result = await getDocument(client, {
    rowId: 'tpl-row',
    kind: 'template',
    assembled: true,
  })

  expect(JSON.stringify(result.content)).toContain('a template does not carry')
  await client.close()
})

it('content read tools: reads the assembled copy from GraphQL when asked for it', async () => {
  gql.queue(
    aboutPageRow(),
    answer(DraftDocumentQuery, {
      documentTrees: {
        nodes: [
          {
            resolvedDocument: { root: [] },
            inlinedSymbolIds: ['sym1'],
          },
        ],
      },
    }),
  )
  const client = await connect()

  const result = await getDocument(client, { rowId: 'r1', assembled: true })

  expect(result.structuredContent).toMatchObject({
    rowId: 'r1',
    content: { root: [] },
    inlinedSymbolIds: ['sym1'],
  })
  await client.close()
})

describe('error redaction', () => {
  let errorLog: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    errorLog = vi.spyOn(logger, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    errorLog.mockRestore()
  })

  async function findDocumentsError() {
    const client = await connect()
    const result = await findDocuments(client, { query: 'a' })
    await client.close()
    expect(result.isError).toBe(true)
    return JSON.stringify(result.content)
  }

  it('redacts internal GraphQL errors instead of forwarding them', async () => {
    gql.queue(
      failure({
        message:
          'Cannot query field "findDocuments" on type "Query". Did you mean "documents"?',
      }),
    )

    const text = await findDocumentsError()

    expect(text).not.toContain('Cannot query field')
    expect(text).toContain('find_documents')
    expect(errorLog).toHaveBeenCalled()
  })

  it('forwards backend-masked messages for known error codes', async () => {
    gql.queue(
      failure({
        message: 'A document with this slug already exists at this level.',
        extensions: { code: ErrorCode.SlugConflict },
      }),
    )

    const text = await findDocumentsError()

    expect(text).toContain('A document with this slug already exists')
    expect(text).not.toContain('GraphQL errors')
  })
})

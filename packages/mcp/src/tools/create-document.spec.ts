import type { Client } from '@modelcontextprotocol/client'
import type { SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import { beforeEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import * as z from 'zod'

import { connectClient, ROUTE_OPTIONS } from '#__fixtures__/handler.js'
import { stubVerifier } from '#auth/__fixtures__/verifier.js'
import {
  AddTreeNodeMutation,
  CreateDocumentFromTemplateMutation,
  CreateDocumentMutation,
  CreateSymbolMutation,
  ResolveTemplateQuery,
  SymbolChildOrdersQuery,
  TreeChildOrdersQuery,
} from '#graphql/operations.js'
import { createMcpRouteHandler } from '#handler.js'
import { CONTENT_WRITE_SCOPE, MCP_REQUIRED_SCOPES } from '#scopes.js'

import type { CreateDocumentInput } from './create-document.js'

import { STAMPS } from './__fixtures__/stamps.js'
import {
  answer,
  type RecordingFetch,
  recordingFetch,
} from './__fixtures__/tool-harness.js'

const WRITER = 'writer-token'
const READER = 'reader-token'

const schemaRegistry: SchemaRegistry = {
  hero: { type: 'hero', props: z.object({}), externalFields: [] },
}

const documentTypeRegistry: DocumentTypeRegistry = {
  page: { type: 'page', meta: z.object({}), externalFields: [] },
}

const verifier = stubVerifier({
  [WRITER]: [...MCP_REQUIRED_SCOPES, CONTENT_WRITE_SCOPE],
  [READER]: MCP_REQUIRED_SCOPES,
})

let gql: RecordingFetch

function connect(token: string) {
  return connectClient(
    createMcpRouteHandler({
      schemaRegistry,
      documentTypeRegistry,
      ...ROUTE_OPTIONS,
      verifier,
      fetchFn: gql.fetchFn,
    }),
    token,
  )
}

function createDocument(client: Client, args: CreateDocumentInput) {
  return client.callTool({ name: 'create_document', arguments: args })
}

function orderRows(orders: string[]) {
  return { nodes: orders.map((orderIndex) => ({ orderIndex })) }
}

function pageOrders(orders: string[]) {
  return answer(TreeChildOrdersQuery, { treeChildren: orderRows(orders) })
}

function symbolOrders(orders: string[]) {
  return answer(SymbolChildOrdersQuery, { symbolChildren: orderRows(orders) })
}

const seeded = answer(CreateDocumentMutation, {
  createDocumentWithContent: { result: { documentId: 'd1' } },
})

function treeNode(rowId: string, slug: string) {
  return answer(AddTreeNodeMutation, {
    addTreeNode: { result: { rowId, slug, slugPath: slug } },
  })
}

beforeEach(() => {
  gql = recordingFetch()
})

describe('write scope gating', () => {
  it('connects a token without content:write and withholds the write tools', async () => {
    const client = await connect(READER)
    const names = (await client.listTools()).tools.map((tool) => tool.name)

    expect(names).not.toContain('create_document')
    expect(names).not.toContain('edit_document')
    expect(names).toContain('get_document')
    await client.close()
  })

  it('serves the write tools to a token that carries content:write', async () => {
    const client = await connect(WRITER)
    const names = (await client.listTools()).tools.map((tool) => tool.name)

    expect(names).toContain('create_document')
    expect(names).toContain('edit_document')
    await client.close()
  })
})

describe('create_document', () => {
  it('commits the content row before the tree node, so the room can load', async () => {
    gql.queue(pageOrders([]), seeded, treeNode('r1', 'about'))
    const client = await connect(WRITER)

    const result = await createDocument(client, {
      kind: 'page',
      name: 'About',
      slug: 'about',
      type: 'page',
    })

    expect(gql.operationNames()).toEqual([
      'McpTreeChildOrders',
      'McpCreateDocument',
      'McpAddTreeNode',
    ])
    expect(result.structuredContent).toMatchObject({
      kind: 'page',
      rowId: 'r1',
      slugPath: 'about',
    })
    await client.close()
  })

  it('advertises a flat input schema with the configured types, and its output schema', async () => {
    const client = await connect(WRITER)

    const tool = (await client.listTools()).tools.find(
      (entry) => entry.name === 'create_document',
    )

    expect(tool?.inputSchema).toMatchObject({
      type: 'object',
      properties: { type: { enum: ['page'] } },
    })
    expect(tool?.outputSchema).toMatchObject({ type: 'object' })
    expect(tool?.outputSchema?.['required']).toEqual([
      'kind',
      'documentId',
      'rowId',
      'slug',
      'slugPath',
    ])
    await client.close()
  })

  it('appends after the existing siblings instead of colliding on the default', async () => {
    gql.queue(pageOrders(['a0', 'a1']), seeded, treeNode('r1', 'x'))
    const client = await connect(WRITER)

    await createDocument(client, {
      kind: 'page',
      name: 'X',
      slug: 'x',
      type: 'page',
    })

    expect(gql.lastCall().variables['orderIndex']).toBe('a2')
    await client.close()
  })

  it('seeds the content row with a blank document carrying the type', async () => {
    gql.queue(pageOrders([]), seeded, treeNode('r1', 'x'))
    const client = await connect(WRITER)

    await createDocument(client, {
      kind: 'page',
      name: 'X',
      slug: 'x',
      type: 'page',
    })

    const ydoc = new Y.Doc()
    Y.applyUpdate(
      ydoc,
      Buffer.from(String(gql.sent[1]!.variables['data']), 'base64'),
    )
    expect(ydoc.getMap('meta').get('type')).toBe('page')
    await client.close()
  })

  it('creates a symbol in a single atomic mutation', async () => {
    gql.queue(
      symbolOrders([]),
      answer(CreateSymbolMutation, {
        createSymbolWithDocument: {
          result: { rowId: 's1', slug: 'footer', slugPath: 'footer' },
        },
      }),
    )
    const client = await connect(WRITER)

    await createDocument(client, {
      kind: 'symbol',
      name: 'Footer',
      slug: 'footer',
    })

    expect(gql.operationNames()).toEqual([
      'McpSymbolChildOrders',
      'McpCreateSymbol',
    ])
    await client.close()
  })

  it('seeds a page from a template and inherits its type', async () => {
    gql.queue(
      pageOrders([]),
      answer(ResolveTemplateQuery, {
        templateTrees: {
          nodes: [
            {
              rowId: 'tpl-row',
              name: 'Tpl',
              slugPath: 'tpl',
              documentId: 'tpl-doc',
              ...STAMPS,
            },
          ],
        },
      }),
      answer(CreateDocumentFromTemplateMutation, {
        createDocumentFromTemplate: {
          result: { documentId: 'd1', type: 'page' },
        },
      }),
      treeNode('r1', 'x'),
    )
    const client = await connect(WRITER)

    await createDocument(client, {
      kind: 'page',
      name: 'X',
      slug: 'x',
      fromTemplate: 'tpl-row',
    })

    expect(gql.operationNames()).toEqual([
      'McpTreeChildOrders',
      'McpResolveTemplate',
      'McpCreateDocumentFromTemplate',
      'McpAddTreeNode',
    ])
    expect(gql.lastCall().variables['type']).toBe('page')
    await client.close()
  })

  it('reports a template row that does not exist', async () => {
    gql.queue(
      pageOrders([]),
      answer(ResolveTemplateQuery, { templateTrees: { nodes: [] } }),
    )
    const client = await connect(WRITER)

    const result = await createDocument(client, {
      kind: 'page',
      name: 'X',
      slug: 'x',
      fromTemplate: 'nope',
    })

    expect(result.isError).toBe(true)
    expect(JSON.stringify(result.content)).toContain('No template for row')
    await client.close()
  })

  it('refuses a template seed for anything but a page', async () => {
    const client = await connect(WRITER)

    const result = await createDocument(client, {
      kind: 'symbol',
      name: 'X',
      slug: 'x',
      fromTemplate: 'tpl-row',
    })

    expect(result.isError).toBe(true)
    expect(JSON.stringify(result.content)).toContain('fromTemplate')
    await client.close()
  })

  it.each<[string, CreateDocumentInput]>([
    ['a page without type or template', { kind: 'page', name: 'X', slug: 'x' }],
    [
      'a page with both type and template',
      { kind: 'page', name: 'X', slug: 'x', type: 'page', fromTemplate: 't' },
    ],
    ['a template without type', { kind: 'template', name: 'X', slug: 'x' }],
    [
      'an empty template id standing in for the type',
      { kind: 'page', name: 'X', slug: 'x', fromTemplate: '' },
    ],
    [
      'a type on a symbol, which has none',
      { kind: 'symbol', name: 'X', slug: 'x', type: 'page' },
    ],
    [
      'an empty slug below the root',
      { kind: 'page', name: 'X', slug: '', parentId: 'f', type: 'page' },
    ],
    [
      'a slug the tree constraint would reject',
      { kind: 'page', name: 'X', slug: 'Not A Slug', type: 'page' },
    ],
  ])('rejects %s before writing anything', async (_, args) => {
    const client = await connect(WRITER)
    const result = await createDocument(client, args)
    expect(result.isError).toBe(true)
    expect(gql.sent).toHaveLength(0)
    await client.close()
  })

  it('rejects an unknown document type before writing anything', async () => {
    const client = await connect(WRITER)
    const result = await createDocument(client, {
      kind: 'page',
      name: 'X',
      slug: 'x',
      type: 'nope',
    })
    expect(result.isError).toBe(true)
    expect(JSON.stringify(result.content)).toContain('page')
    expect(gql.sent).toHaveLength(0)
    await client.close()
  })

  it('creates the homepage from a root page with an empty slug', async () => {
    gql.queue(pageOrders([]), seeded, treeNode('home', ''))
    const client = await connect(WRITER)

    const result = await createDocument(client, {
      kind: 'page',
      name: 'Home',
      slug: '',
      type: 'page',
    })

    expect(result.structuredContent).toMatchObject({
      rowId: 'home',
      slugPath: '',
    })
    await client.close()
  })
})

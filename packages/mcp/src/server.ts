import type { McpServerFactory } from '@modelcontextprotocol/server'
import type { SchemaRegistry } from '@rblocks/core/cms'

import { McpServer } from '@modelcontextprotocol/server'

import type { DocumentTypeDescriptor } from './registry/document-types.js'
import type { ComponentDescriptor } from './registry/project-schema.js'
import type { McpDocumentTypeRegistry } from './registry/types.js'

import packageJson from '../package.json' with { type: 'json' }
import { agentIdentity } from './collab/identity.js'
import { createGraphQLClient } from './graphql/client.js'
import { CONTENT_WRITE_SCOPE } from './scopes.js'
import { registerComponentTools } from './tools/components.js'
import { registerContentReadTools } from './tools/content-read.js'
import { registerCreateDocumentTool } from './tools/create-document.js'
import { registerDocumentTypesTool } from './tools/document-types.js'
import { registerEditDocumentTool } from './tools/edit-document.js'
import { readLiveDocument } from './tools/read-live.js'

export interface ServerInfo {
  name: string
  version: string
}

export const DEFAULT_SERVER_INFO: ServerInfo = {
  name: packageJson.name,
  version: packageJson.version,
}

/** What a caller cannot infer from the tool schemas alone; per-project component/document-type vocabulary is described by the tools instead. */
const SERVER_INSTRUCTIONS = [
  'Pages, symbols and templates are trees of typed components. A page is built',
  'by creating the document, then applying component ops to it.',
  '',
  'Before authoring a component, call describe_component. Its `defaultProps`',
  'and `defaultSlots` decide the work. A prop omitted entirely is filled from',
  '`defaultProps`, but that merge is one level deep — naming a key replaces its',
  'whole value — so send a nested object whole rather than partially, or the',
  'defaults nested inside it are lost. A slot named in `defaultSlots` arrives',
  'already holding real child nodes with real copy shared across every document',
  'using that component — usually worth rewriting with set_props rather than',
  'appending to.',
  '',
  'Text-bearing props are richtext holding ProseMirror JSON, not strings. Node',
  'names do not follow the tag name, so copy the `example` document that',
  'describe_component reports for each field. edit_document checks richtext',
  "against that field's own schema and reports violations instead of writing",
  'them.',
  '',
  'A richtext field that already holds content is edited per block with the',
  '`edit_richtext` op: address top-level blocks by their get_document index and',
  'pass `expect` so a stale read refuses instead of overwriting a parallel',
  'human edit. Only the addressed blocks change. A whole-field set_props write',
  'is for first fills, `singleBlock` fields, and deliberate full rewrites.',
  '',
  'Node ids are generated, so creating a component and filling its slots takes',
  'two batches: the `created` ids that edit_document returns are what build a',
  '`${nodeId}:${slotName}` slot id for the next one.',
  '',
  'Assets and page links are referenced by id, never by URL or path — resolve',
  'one with find_assets or find_documents first. An empty asset library means',
  'image props stay null; never invent an id.',
  '',
  'Write such a prop as the id alone (`{"image": "<assetId>"}`) and let',
  'edit_document build the reference from the row: the object describe_component',
  'shows under that path is what gets stored, not what you send. Writing part of',
  'one, as in `image.id`, stores a reference the editor cannot render.',
  '',
  'Edits land on the draft in a live collaboration room a human may be editing',
  'at the same time. Publishing is a separate, deliberate act that these tools',
  'do not perform.',
].join('\n')

export interface McpServerFactoryOptions {
  components: ComponentDescriptor[]
  documentTypes: DocumentTypeDescriptor[]
  /** GraphQL endpoint the content tools query as the requesting user. */
  graphqlEndpoint: string
  /** Websocket URL of the collaboration endpoint, for the editing tools. */
  collabUrl: string
  /** The live schemas, needed to materialise and validate node props. */
  schemaRegistry: SchemaRegistry
  /** The live document-type schemas, needed to validate document metadata. */
  documentTypeRegistry: McpDocumentTypeRegistry
  serverInfo?: ServerInfo
  fetchFn?: typeof fetch
}

export function buildMcpServerFactory(
  options: McpServerFactoryOptions,
): McpServerFactory {
  const serverInfo = options.serverInfo ?? DEFAULT_SERVER_INFO
  return (ctx) => {
    const server = new McpServer(serverInfo, {
      instructions: SERVER_INSTRUCTIONS,
    })
    registerComponentTools(server, options.components)
    registerDocumentTypesTool(server, options.documentTypes)

    // Content tools act as the caller, so they exist only where a token does.
    // The endpoint gate already rejects unauthenticated requests; this guards
    // any other construction path.
    const token = ctx.authInfo?.token
    if (token) {
      const gql = createGraphQLClient({
        endpoint: options.graphqlEndpoint,
        token,
        ...(options.fetchFn ? { fetchFn: options.fetchFn } : {}),
      })
      registerContentReadTools(server, {
        gql,
        readLive: async (target) =>
          await readLiveDocument({
            collabUrl: options.collabUrl,
            token,
            variantId: target.variantId,
            documentId: target.documentId,
            user: () => agentIdentity(gql),
            registry: options.schemaRegistry,
          }),
      })
      // The gate only requires content:read, so write is enforced here. Whether
      // the USER still holds the permission is re-derived from their live role
      // on every GraphQL request and room connection.
      if (ctx.authInfo?.scopes?.includes(CONTENT_WRITE_SCOPE)) {
        registerCreateDocumentTool(server, gql, options.documentTypes)
        registerEditDocumentTool(server, {
          gql,
          components: options.components,
          schemaRegistry: options.schemaRegistry,
          documentTypeRegistry: options.documentTypeRegistry,
          collabUrl: options.collabUrl,
          token,
        })
      }
    }
    return server
  }
}

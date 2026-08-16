import type {
  Implementation,
  McpServerFactory,
} from '@modelcontextprotocol/server'
import type { SchemaRegistry } from '@rblocks/core/cms'

import { McpServer } from '@modelcontextprotocol/server'

import type { GraphQLClient } from './graphql/client.js'
import type { DocumentTypeDescriptor } from './registry/document-types.js'
import type { ComponentDescriptor } from './registry/project-schema.js'
import type { McpDocumentTypeRegistry } from './registry/types.js'

import packageJson from '../package.json' with { type: 'json' }
import { BLOCKS_MCP_ICONS } from './brand.js'
import { agentIdentity } from './collab/identity.js'
import { createGraphQLClient } from './graphql/client.js'
import { ASSET_WRITE_SCOPE, CONTENT_WRITE_SCOPE } from './scopes.js'
import { registerAssetMetadataTool } from './tools/assets/describe-metadata.js'
import { registerAssetTools } from './tools/assets/find-assets.js'
import { registerFinishUploadTool } from './tools/assets/finish-upload.js'
import { registerUpdateAssetTool } from './tools/assets/update-asset.js'
import { registerUploadAssetTool } from './tools/assets/upload-asset.js'
import { registerComponentTools } from './tools/components.js'
import { registerContentReadTools } from './tools/content-read.js'
import { registerCreateDocumentTool } from './tools/create-document.js'
import { registerDocumentTypesTool } from './tools/document-types.js'
import { registerEditDocumentTool } from './tools/edit-document.js'
import { ToolServer } from './tools/guard.js'
import { readLiveDocument } from './tools/read-live.js'
import { registerManageTreeTool } from './tools/trees/manage-tree.js'
import { registerCreateVariantTool } from './tools/variants/create-variant.js'
import { registerUpdateVariantTool } from './tools/variants/update-variant.js'

export const DEFAULT_SERVER_INFO: Implementation = {
  name: packageJson.name,
  version: packageJson.version,
  icons: [...BLOCKS_MCP_ICONS],
}

/** What a caller cannot infer from the tool schemas alone; per-project component/document-type vocabulary is described by the tools instead. */
const SERVER_INSTRUCTIONS = [
  'Pages, symbols and templates are trees of typed components. A page is built',
  'by creating the document, then applying component ops to it.',
  '',
  'Before authoring a component, call describe_component. Its `defaultProps`',
  'and `defaultSlots` decide the work. A prop omitted entirely is filled from',
  '`defaultProps`, but that merge is one level deep: naming a key replaces its',
  'whole value, so send a nested object whole rather than partially, or the',
  'defaults nested inside it are lost. A slot named in `defaultSlots` arrives',
  'already holding real child nodes with real copy shared across every document',
  'using that component. Pass `"seedDefaultSlots": false` on the add_component',
  'to create its slots empty instead of appending to that content, or a list of',
  'slot names to empty only those.',
  '',
  'Text props are richtext holding ProseMirror JSON, not strings. Node names',
  'do not follow the tag name, so copy the `example` document that',
  'describe_component reports for each field. edit_document checks richtext',
  "against that field's own schema and reports violations instead of writing",
  'them. A link inside richtext is a `link` mark on the text, not a node;',
  "describe_component reports each field's kinds as `linkKinds`. A document",
  'link takes a page row id, like a link prop.',
  '',
  'A richtext field that already holds content is edited per block with the',
  '`edit_richtext` op: address top-level blocks by their get_document index and',
  'pass `expect` so a stale read refuses instead of overwriting a parallel',
  'human edit. Only the addressed blocks change. A `singleBlock` field is one',
  'block, edited with `replace` at index 0. A whole-field set_props write',
  'is for first fills and deliberate full rewrites.',
  '',
  'Node ids are generated, so the slot id of a node that already exists is',
  '`${nodeId}:${slotName}`, built from get_document or from the `created` ids',
  'edit_document returns.',
  '',
  'Within ONE batch no id is needed: give the add_component that creates the',
  'parent a `ref`, a short alias you choose, and address its slots from later',
  'ops as `@<ref>:<slotName>`. The defining op must come first, refs chain, and',
  '`@` addresses only `parent`; every other field takes a real node id, so a',
  'set_props or edit_richtext on a node this batch creates waits for the next',
  'one.',
  '',
  'Assets and page links are referenced by id, never by URL or path. Resolve',
  'one with find_assets or find_documents first. find_assets with no arguments',
  'covers every folder, so an empty result there really is an empty library.',
  'Never invent an id: either add the file with upload_asset, or leave the prop',
  'null. An asset can only be referenced once its state is `ready`.',
  '',
  'Write such a prop as the id alone (`{"image": "<assetId>"}`) and let',
  'edit_document build the reference from the row: `$asset`, `kind`, `width`,',
  '`height` and `thumbhash` come from the library and whatever you send for',
  'them is ignored. Writing one of those alone, as in `image.id`, stores a',
  'reference the editor cannot render and is refused.',
  '',
  'An asset prop also takes a few keys of its own, beside the id',
  '(`{"image": {"id": "<assetId>", "alt": "…"}}`) or at their own path',
  '(`{"image.alt": "…"}`). `alt` overrides the asset\'s alt text here only.',
  'On images, `priority` marks it above the fold and `image` crops, rotates',
  'or sets its focal point, again for this placement only. The stored file is',
  'never changed. describe_component shows their shape under',
  '`AssetReference` and `AssetImageOptions`.',
  '',
  'That shorthand belongs to component props (add_component `props` and',
  'set_props `patch`) and nowhere else. set_document_meta parses each field',
  'against the document type schema exactly as list_document_types reports it,',
  'so an asset field there takes the whole object (`$asset`, `id`, `kind` and',
  'the snapshot keys) and refuses a bare id; find_assets already reports every',
  'value it needs.',
  '',
  'A document holds one or more variants: time-windowed alternatives sharing',
  'one slug. get_document and edit_document act on the variant the editor opens',
  'unless a `variant` id is passed, and get_document lists the others. Searching',
  'matches content in ANY variant, so a hit whose text you cannot find is',
  'probably in a variant you are not reading.',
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
  /** Projected custom asset-metadata schema; absent when the app defines none. */
  assetMetadataSchema?: Record<string, unknown>
  /** Hostnames `upload_asset` may fetch a `sourceUrl` from. Empty means any public host. */
  uploadAllowedHosts?: readonly string[]
  serverInfo?: Implementation
  fetchFn?: typeof fetch
}

function registerReadTools(
  tools: ToolServer,
  options: McpServerFactoryOptions,
  gql: GraphQLClient,
  token: string,
) {
  registerContentReadTools(tools, {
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
  registerAssetTools(tools, gql)
  if (options.assetMetadataSchema) {
    registerAssetMetadataTool(tools, options.assetMetadataSchema)
  }
}

/**
 * The gate requires only the read pair, so write scopes are checked here; the
 * backend re-derives the user's live permissions on every request anyway.
 */
function registerWriteTools(
  tools: ToolServer,
  options: McpServerFactoryOptions,
  gql: GraphQLClient,
  token: string,
  scopes: readonly string[],
) {
  if (scopes.includes(ASSET_WRITE_SCOPE)) {
    registerUpdateAssetTool(tools, gql)
    registerUploadAssetTool(tools, {
      gql,
      ...(options.uploadAllowedHosts
        ? { allowedHosts: options.uploadAllowedHosts }
        : {}),
    })
    registerFinishUploadTool(tools, gql)
  }
  // One tool spans all four trees, and the asset tree answers to another scope.
  if (
    scopes.includes(CONTENT_WRITE_SCOPE) ||
    scopes.includes(ASSET_WRITE_SCOPE)
  ) {
    registerManageTreeTool(tools, { gql, scopes })
  }
  if (!scopes.includes(CONTENT_WRITE_SCOPE)) return

  registerCreateDocumentTool(tools, gql, options.documentTypes)
  registerCreateVariantTool(tools, gql)
  registerUpdateVariantTool(tools, gql)
  registerEditDocumentTool(tools, {
    gql,
    components: options.components,
    schemaRegistry: options.schemaRegistry,
    documentTypeRegistry: options.documentTypeRegistry,
    collabUrl: options.collabUrl,
    token,
  })
}

export function buildMcpServerFactory(
  options: McpServerFactoryOptions,
): McpServerFactory {
  const serverInfo = options.serverInfo ?? DEFAULT_SERVER_INFO
  return (ctx) => {
    const server = new McpServer(serverInfo, {
      instructions: SERVER_INSTRUCTIONS,
    })
    const tools = new ToolServer(server)
    registerComponentTools(tools, options.components)
    registerDocumentTypesTool(tools, options.documentTypes)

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
      registerReadTools(tools, options, gql, token)
      registerWriteTools(tools, options, gql, token, ctx.authInfo?.scopes ?? [])
    }
    return server
  }
}

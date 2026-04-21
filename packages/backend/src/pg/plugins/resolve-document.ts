import {
  collectSymbolRefs,
  inlineSymbols,
  type StaticDocument,
} from '@rblocks/core/cms/static'
import { loadOneWithPgClient, type PgClient } from 'postgraphile/@dataplan/pg'
import { extendSchema, gql } from 'postgraphile/utils'

import { serializeFromBinary } from '#lib/serialize.js'

async function resolvePathId(
  client: PgClient,
  slugPath: string,
  resolveFunction: string,
) {
  const { rows } = await client.query<Record<string, unknown>>({
    text: `select id from ${resolveFunction}($1)`,
    values: [slugPath],
  })
  return (rows[0]?.['id'] as string) ?? null
}

async function fetchSymbolsRecursive(
  client: PgClient,
  docIds: string[],
  usePublished: boolean,
): Promise<Map<string, StaticDocument>> {
  const symbolMap = new Map<string, StaticDocument>()
  const queue = [...docIds]
  const visited = new Set<string>()

  while (queue.length > 0) {
    const batch = queue.filter((id) => !visited.has(id))
    if (batch.length === 0) break
    for (const id of batch) visited.add(id)

    const placeholders = batch.map((_, i) => `$${i + 1}`).join(',')
    // oxlint-disable-next-line no-await-in-loop
    const { rows } = await client.query<Record<string, unknown>>({
      text: usePublished
        ? `select id, published_data from app_public.document where id in (${placeholders}) and published_data is not null`
        : `select id, data, published_data from app_public.document where id in (${placeholders})`,
      values: batch,
    })

    for (const row of rows) {
      let symbolDoc: StaticDocument
      if (usePublished || row['published_data']) {
        symbolDoc = row['published_data'] as StaticDocument
      } else {
        symbolDoc = serializeFromBinary(row['data'] as Buffer).staticDoc
      }
      symbolMap.set(row['id'] as string, symbolDoc)
      for (const ref of collectSymbolRefs(symbolDoc.root)) {
        if (!visited.has(ref)) queue.push(ref)
      }
    }
  }

  return symbolMap
}

async function resolveDocumentJson(
  client: PgClient,
  documentId: string,
  usePublished: boolean,
) {
  let pageDoc: StaticDocument

  if (usePublished) {
    const { rows } = await client.query<Record<string, unknown>>({
      text: `select published_data from app_public.document where id = $1 and published_data is not null`,
      values: [documentId],
    })
    const row = rows[0]
    if (!row) return null
    pageDoc = row['published_data'] as StaticDocument
  } else {
    const { rows } = await client.query<Record<string, unknown>>({
      text: `select data, published_data from app_public.document where id = $1`,
      values: [documentId],
    })
    const row = rows[0]
    if (!row) return null
    pageDoc = row['published_data']
      ? (row['published_data'] as StaticDocument)
      : serializeFromBinary(row['data'] as Buffer).staticDoc
  }

  const symbolDocIds = collectSymbolRefs(pageDoc.root)
  if (symbolDocIds.length === 0) return pageDoc

  const symbolMap = await fetchSymbolsRecursive(
    client,
    symbolDocIds,
    usePublished,
  )
  return { root: inlineSymbols(pageDoc.root, symbolMap) }
}

export const ResolveDocumentPlugin = extendSchema((build) => {
  const documentTreeResource =
    build.input.pgRegistry.pgResources['document_tree']
  const symbolTreeResource = build.input.pgRegistry.pgResources['symbol_tree']
  const executor = documentTreeResource!.executor

  return {
    typeDefs: gql`
      extend type Query {
        """
        Resolves a page by its URL slug path (e.g. \`products/widgets\`).
        Returns the published version of the page. Accessible by anonymous users.
        Use the \`resolvedDocument\` field to get the fully assembled page content with all symbols inlined.
        """
        resolvePublishedPage(slugPath: String!): DocumentTree

        """
        Resolves a page by its URL slug path. Returns the current draft/live version.
        Requires authentication. Falls back to published content for symbols.
        """
        resolvePage(slugPath: String!): DocumentTree

        """
        Resolves a symbol by its path (e.g. \`navigation/header\`).
        Returns the published version. Accessible by anonymous users.
        """
        resolvePublishedSymbol(slugPath: String!): SymbolTree

        """
        Resolves a symbol by its path. Returns the current draft/live version.
        Requires authentication.
        """
        resolveSymbol(slugPath: String!): SymbolTree
      }

      extend type DocumentTree {
        """
        The fully resolved document content as JSON. All \`$symbol-ref\` nodes are
        replaced inline with the referenced symbol's content, recursively.
        For published pages, uses published symbol content. Only computed when requested.
        """
        resolvedDocument: JSON
      }

      extend type Symbol {
        """
        The fully resolved symbol content as JSON. Nested symbol references are
        inlined recursively. Only computed when requested.
        """
        resolvedDocument: JSON
      }
    `,
    objects: {
      Query: {
        plans: {
          resolvePublishedPage(_$root, fieldArgs) {
            const $slugPath = fieldArgs.getRaw(['slugPath'])
            const $id = loadOneWithPgClient(
              executor,
              $slugPath,
              (client, slugPaths) =>
                Promise.all(
                  slugPaths.map((s) =>
                    resolvePathId(client, s, 'app_public.resolve_tree_path'),
                  ),
                ),
            )
            return documentTreeResource!.get({ id: $id })
          },
          resolvePage(_$root, fieldArgs) {
            const $slugPath = fieldArgs.getRaw(['slugPath'])
            const $id = loadOneWithPgClient(
              executor,
              $slugPath,
              (client, slugPaths) =>
                Promise.all(
                  slugPaths.map((s) =>
                    resolvePathId(client, s, 'app_public.resolve_tree_path'),
                  ),
                ),
            )
            return documentTreeResource!.get({ id: $id })
          },
          resolvePublishedSymbol(_$root, fieldArgs) {
            const $slugPath = fieldArgs.getRaw(['slugPath'])
            const $id = loadOneWithPgClient(
              executor,
              $slugPath,
              (client, slugPaths) =>
                Promise.all(
                  slugPaths.map((s) =>
                    resolvePathId(client, s, 'app_public.resolve_symbol_path'),
                  ),
                ),
            )
            return symbolTreeResource!.get({ id: $id })
          },
          resolveSymbol(_$root, fieldArgs) {
            const $slugPath = fieldArgs.getRaw(['slugPath'])
            const $id = loadOneWithPgClient(
              executor,
              $slugPath,
              (client, slugPaths) =>
                Promise.all(
                  slugPaths.map((s) =>
                    resolvePathId(client, s, 'app_public.resolve_symbol_path'),
                  ),
                ),
            )
            return symbolTreeResource!.get({ id: $id })
          },
        },
      },
      DocumentTree: {
        plans: {
          resolvedDocument($record) {
            const $documentId = $record.get('document_id')
            return loadOneWithPgClient(
              executor,
              $documentId,
              (client, documentIds) =>
                Promise.all(
                  documentIds.map((documentId) => {
                    if (!documentId) return null
                    return resolveDocumentJson(
                      client,
                      documentId as string,
                      true,
                    )
                  }),
                ),
            )
          },
        },
      },
      Symbol: {
        plans: {
          resolvedDocument($record) {
            const $documentId = $record.get('document_id')
            return loadOneWithPgClient(
              executor,
              $documentId,
              (client, documentIds) =>
                Promise.all(
                  documentIds.map((documentId) => {
                    if (!documentId) return null
                    return resolveDocumentJson(
                      client,
                      documentId as string,
                      true,
                    )
                  }),
                ),
            )
          },
        },
      },
    },
  }
}, 'ResolveDocumentPlugin')

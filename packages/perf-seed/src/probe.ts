import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { pool } from '@rblocks/backend/pg/pool'
import {
  AdminAuditEventsCountDocument,
  AdminAuditEventsDocument,
  AssetFolderNodesDocument,
  AssetSearchNodesDocument,
  AuditPublishDetailDocument,
  CollectionTreeNodesDocument,
  ContentCollectionItemsDocument,
  ContentDocumentItemsBatchDocument,
  DeletedCollectionItemsDocument,
  DocumentPublishHistoryDocument,
  DraftPublishDocument,
  FetchSubtreeDocument,
  NodeUsagesDocument,
  OrphanedDocumentsDocument,
} from '@rblocks/core/internal/gql/graphql.js'

import type { ExplainedSql } from './api.js'
import type { SeedActor } from './db.js'

import { type Api, createApi } from './api.js'
import { daysFromNow } from './time.js'

const RUNS = 3

interface Targets {
  admin: SeedActor
  destinations: string
  hotels: string
  home: string
  hotSymbol: string
  assetFolder: string
  largestPublishAudit: string
}

interface Probe {
  name: string
  document: TypedDocumentNode<unknown, never>
  variables: unknown
}

const TARGETS_SQL = `
select
  (select json_build_object('userId', id, 'email', email, 'name', name, 'role', role, 'clientId', null)
     from app_auth."user" where role = 'admin' order by "createdAt" limit 1) as admin,
  (select id from app_public.document_tree where parent_id is null and slug = 'destinations') as destinations,
  (select id from app_public.document_tree where parent_id is null and slug = 'hotels') as hotels,
  (select document_id from app_public.document_tree where parent_id is null and slug = '') as home,
  (select t.id from app_public.symbol_tree t
     join app_public.content_ref r on r.kind = 'symbol' and r.document_id = t.document_id
     group by t.id order by count(*) desc limit 1) as "hotSymbol",
  (select t.parent_id from app_public.asset_tree t where t.node_type = 'asset'
     group by t.parent_id order by count(*) desc limit 1) as "assetFolder",
  (select d.audit_id from app_public.audit_publish_detail d order by d.op_count desc limit 1) as "largestPublishAudit"
`

function probes(targets: Targets): Probe[] {
  const probe = <TVariables>(
    name: string,
    document: TypedDocumentNode<unknown, TVariables>,
    variables: TVariables,
  ) => ({ name, document, variables }) as Probe
  return [
    probe('audit: latest page', AdminAuditEventsDocument, {
      first: 50,
      desc: true,
    }),
    probe('audit: 6 months back', AdminAuditEventsDocument, {
      first: 50,
      desc: true,
      from: daysFromNow(-270),
      to: daysFromNow(-90),
    }),
    probe('audit: count', AdminAuditEventsCountDocument, {}),
    probe('usages: destinations', NodeUsagesDocument, {
      nodeId: targets.destinations,
      danglingOnly: false,
      first: 50,
    }),
    probe('usages: hottest symbol', NodeUsagesDocument, {
      nodeId: targets.hotSymbol,
      danglingOnly: false,
      first: 50,
    }),
    probe('trash: documents', OrphanedDocumentsDocument, { first: 50 }),
    probe('trash: posts', DeletedCollectionItemsDocument, {
      collection: 'posts',
      first: 50,
    }),
    probe('tree: hotels subtree', FetchSubtreeDocument, {
      rootId: targets.hotels,
    }),
    probe('assets: fullest folder', AssetFolderNodesDocument, {
      folderId: targets.assetFolder,
      first: 50,
    }),
    probe('assets: search', AssetSearchNodesDocument, {
      search: 'sunset',
      first: 50,
    }),
    probe('history: home', DocumentPublishHistoryDocument, {
      documentId: targets.home,
      first: 20,
    }),
    probe('publish: draft', DraftPublishDocument, { first: 50 }),
    probe('posts: newest live', ContentCollectionItemsDocument, {
      collection: 'posts',
      published: true,
      sort: 'date',
      desc: true,
      first: 12,
    }),
    probe('posts: featured live', ContentCollectionItemsDocument, {
      collection: 'posts',
      published: true,
      filter: { featured: true },
      sort: 'date',
      desc: true,
      first: 12,
    }),
    probe('posts: draft search', ContentCollectionItemsDocument, {
      collection: 'posts',
      published: false,
      search: 'harbour',
      first: 20,
    }),
    probe('categories: tree', CollectionTreeNodesDocument, {
      collection: 'categories',
      first: 500,
    }),
    probe('pages: recently published', ContentDocumentItemsBatchDocument, {
      queries: [{ sort: '$publishedAt', desc: true, first: 12 }],
      published: true,
      ancestors: false,
    }),
    probe('publish detail: largest', AuditPublishDetailDocument, {
      auditId: targets.largestPublishAudit,
    }),
  ]
}

function millis(explain: string | undefined, label: string) {
  const match =
    explain && new RegExp(`${label}: ([\\d.]+) ms`, 'u').exec(explain)
  return match ? Number(match[1]) : 0
}

function seqScans(statements: readonly ExplainedSql[]) {
  const scanned = statements.flatMap((statement) =>
    [...(statement.explain ?? '').matchAll(/Seq Scan on (\S+)/gu)].map(
      (match) => match[1]!,
    ),
  )
  return [...new Set(scanned)].join(' ')
}

async function measure(api: Api, admin: SeedActor, probe: Probe) {
  const run = api.explainAs(admin)
  let best = Infinity
  let statements: ExplainedSql[] = []
  for (let i = 0; i < RUNS; i++) {
    const start = performance.now()
    statements = await run(probe.document, probe.variables as never)
    best = Math.min(best, performance.now() - start)
  }
  return {
    probe: probe.name,
    'wall ms': Math.round(best),
    sql: statements.length,
    'db ms': Number(
      statements
        .reduce((sum, s) => sum + millis(s.explain, 'Execution Time'), 0)
        .toFixed(1),
    ),
    'plan ms': Number(
      statements
        .reduce((sum, s) => sum + millis(s.explain, 'Planning Time'), 0)
        .toFixed(1),
    ),
    'seq scans': seqScans(statements),
  }
}

const writeStderr = process.stderr.write.bind(process.stderr)
/** The executor also logs every plan it attaches; the table below is the summary. */
process.stderr.write = ((chunk: string | Uint8Array, ...rest: never[]) =>
  String(chunk).includes('PgExecutor:explain')
    ? true
    : writeStderr(chunk, ...rest)) as typeof process.stderr.write

const { rows } = await pool.query<Targets>(TARGETS_SQL)
const api = await createApi()
try {
  const results = []
  for (const entry of probes(rows[0]!)) {
    results.push(await measure(api, rows[0]!.admin, entry))
  }
  console.table(results)
} finally {
  await api.release()
}

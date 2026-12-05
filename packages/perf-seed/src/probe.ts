import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { pool } from '@rblocks/backend/pg/pool'
import {
  AdminAuditEventsCountQuery,
  AdminAuditEventsQuery,
  AuditPublishChangeDiffQuery,
  AuditPublishChangeOptionsQuery,
  AuditPublishDetailQuery,
} from '@rblocks/core/internal/app/admin/operations.js'
import {
  AssetFolderNodesQuery,
  AssetSearchNodesQuery,
} from '@rblocks/core/internal/cms/assets/gallery/operations.js'
import {
  CollectionItemHistoryQuery,
  CollectionTreeNodesQuery,
  DeletedCollectionItemsQuery,
} from '@rblocks/core/internal/cms/collections/operations.js'
import { FetchSubtreeQuery } from '@rblocks/core/internal/cms/document-tree/operations.js'
import { DraftPublishQuery } from '@rblocks/core/internal/cms/publish/operations.js'
import { NodeUsagesQuery } from '@rblocks/core/internal/cms/references/operations.js'
import {
  DocumentPublishHistoryQuery,
  OrphanedDocumentsQuery,
} from '@rblocks/core/internal/cms/restore/operations.js'
import {
  ContentCollectionItemsCountQuery,
  ContentCollectionItemsQuery,
} from '@rblocks/core/internal/content/collections/operations.js'
import {
  ContentDocumentItemsBatchQuery,
  ContentDocumentItemsCountQuery,
} from '@rblocks/core/internal/content/documents/operations.js'

import type { ExplainedSql } from './api.js'
import type { SeedActor } from './db.js'

import { type Api, createApi } from './api.js'
import { ADMIN_SQL, CATEGORY_PARENT_SQL } from './targets.js'
import { DAY, daysFromNow } from './time.js'

const RUNS = 3
const PAGE = 51
const COUNT_CAP = 10_000

interface Targets {
  admin: SeedActor
  destinations: string
  hotels: string
  home: string
  hotSymbol: string
  assetFolder: string
  largestPublishAudit: string
  largestPublishChange: string
  mostPublishedItem: string
  categoryParent: string
  authors: string[]
  newestEdit: Date
}

interface Probe {
  name: string
  document: TypedDocumentNode<unknown, never>
  variables: unknown
}

const TARGETS_SQL = `
with largest as (
  select d.audit_id from app_public.audit_publish_detail d order by d.op_count desc limit 1
)
select
  ${ADMIN_SQL} as admin,
  (select id from app_public.document_tree where parent_id is null and slug = 'destinations') as destinations,
  (select id from app_public.document_tree where parent_id is null and slug = 'hotels') as hotels,
  (select document_id from app_public.document_tree where parent_id is null and slug = '') as home,
  (select t.id from app_public.symbol_tree t
     join app_public.content_ref r on r.kind = 'symbol' and r.document_id = t.document_id
     group by t.id order by count(*) desc limit 1) as "hotSymbol",
  (select t.parent_id from app_public.asset_tree t where t.node_type = 'asset'
     group by t.parent_id order by count(*) desc limit 1) as "assetFolder",
  (select audit_id from largest) as "largestPublishAudit",
  (select c.id from app_public.audit_publish_change c
     where c.audit_id = (select audit_id from largest)
     order by c.label, c.id limit 1) as "largestPublishChange",
  (select h.item_id from app_public.collection_item_history h
     group by h.item_id order by count(*) desc limit 1) as "mostPublishedItem",
  ${CATEGORY_PARENT_SQL} as "categoryParent",
  (select json_agg(a.id) from (select i.id from app_public.collection_item i
     join app_public.collection c on c.id = i.collection_id
     where c.name = 'authors' and i.deleted_at is null order by i.id limit 2) as a) as authors,
  (select max(i.updated_at) from app_public.collection_item i
     join app_public.collection c on c.id = i.collection_id
     where c.name = 'posts' and i.deleted_at is null) as "newestEdit"
`

const probe = <TVariables>(
  name: string,
  document: TypedDocumentNode<unknown, TVariables>,
  variables: TVariables,
) => ({ name, document, variables }) as Probe

function draftFilters({ authors, categoryParent, newestEdit }: Targets) {
  const year = newestEdit.getUTCFullYear() - 1
  return {
    'status changed': { $status: 'changed' },
    'status draft or changed': { $status: { in: ['draft', 'changed'] } },
    'status published': { $status: 'published' },
    featured: { featured: true },
    'two authors': { author: { in: authors } },
    'within a category': { category: { within: [categoryParent] } },
    'a year of dates': { date: { gte: `${year}-01-01`, lte: `${year}-12-31` } },
    'a month of edits': {
      $updatedAt: {
        gte: new Date(newestEdit.getTime() - 30 * DAY).toISOString(),
        lte: newestEdit.toISOString(),
      },
    },
  }
}

function draftProbes(targets: Targets) {
  const posts = { collection: 'posts', published: false }
  const page = { ...posts, first: PAGE, fields: ['title'] }
  return Object.entries(draftFilters(targets)).flatMap(([name, filter]) => [
    probe(`drafts, ${name}`, ContentCollectionItemsQuery, { ...page, filter }),
    probe(`drafts, ${name}: latest edits`, ContentCollectionItemsQuery, {
      ...page,
      filter,
      sort: '$updatedAt',
      desc: true,
    }),
    probe(`drafts, ${name}: by title`, ContentCollectionItemsQuery, {
      ...page,
      filter,
      sort: 'title',
    }),
    probe(`drafts, ${name}: count`, ContentCollectionItemsCountQuery, {
      ...posts,
      filter,
      cap: COUNT_CAP,
    }),
  ])
}

function probes(targets: Targets): Probe[] {
  return [
    probe('audit: latest page', AdminAuditEventsQuery, {
      first: 50,
      desc: true,
    }),
    probe('audit: 6 months back', AdminAuditEventsQuery, {
      first: 50,
      desc: true,
      from: daysFromNow(-270),
      to: daysFromNow(-90),
    }),
    probe('audit: count', AdminAuditEventsCountQuery, {}),
    probe('usages: destinations', NodeUsagesQuery, {
      nodeIds: [targets.destinations],
      danglingOnly: false,
      first: 50,
    }),
    probe('usages: hottest symbol', NodeUsagesQuery, {
      nodeIds: [targets.hotSymbol],
      danglingOnly: false,
      first: 50,
    }),
    probe('trash: documents', OrphanedDocumentsQuery, { first: 50 }),
    probe('trash: posts', DeletedCollectionItemsQuery, {
      collection: 'posts',
      first: 50,
    }),
    probe('tree: hotels subtree', FetchSubtreeQuery, {
      rootId: targets.hotels,
    }),
    probe('assets: fullest folder', AssetFolderNodesQuery, {
      folderId: targets.assetFolder,
      first: 50,
    }),
    probe('assets: search', AssetSearchNodesQuery, {
      search: 'sunset',
      first: 50,
    }),
    probe('history: home', DocumentPublishHistoryQuery, {
      documentId: targets.home,
      first: 20,
    }),
    probe('publish: draft', DraftPublishQuery, { first: 50 }),
    probe('posts: newest live', ContentCollectionItemsQuery, {
      collection: 'posts',
      published: true,
      sort: 'date',
      desc: true,
      first: 12,
    }),
    probe('posts: featured live', ContentCollectionItemsQuery, {
      collection: 'posts',
      published: true,
      filter: { featured: true },
      sort: 'date',
      desc: true,
      first: 12,
    }),
    probe('posts: featured count', ContentCollectionItemsCountQuery, {
      collection: 'posts',
      published: true,
      filter: { featured: true },
    }),
    probe('posts: within a category', ContentCollectionItemsQuery, {
      collection: 'posts',
      published: true,
      filter: { category: { within: targets.categoryParent } },
      sort: 'date',
      desc: true,
      first: 12,
    }),
    probe('posts: draft search', ContentCollectionItemsQuery, {
      collection: 'posts',
      published: false,
      search: 'harbour',
      first: 20,
    }),
    probe('categories: tree', CollectionTreeNodesQuery, {
      collection: 'categories',
      first: 500,
    }),
    probe('categories: names with ancestors', ContentCollectionItemsQuery, {
      collection: 'categories',
      published: true,
      fields: ['name'],
      withAncestors: true,
      first: 100,
    }),
    probe('pages: count', ContentDocumentItemsCountQuery, {
      published: true,
      filter: { $type: 'page' },
    }),
    probe('pages: within hotels', ContentDocumentItemsBatchQuery, {
      queries: [
        { filter: { $type: 'page', $within: targets.hotels }, first: 12 },
      ],
      published: true,
      ancestors: true,
    }),
    probe('pages: recently published', ContentDocumentItemsBatchQuery, {
      queries: [{ sort: '$publishedAt', desc: true, first: 12 }],
      published: true,
      ancestors: false,
    }),
    probe('publish detail: largest', AuditPublishDetailQuery, {
      auditId: targets.largestPublishAudit,
    }),
    probe('publish detail: search', AuditPublishChangeOptionsQuery, {
      auditId: targets.largestPublishAudit,
      search: 'a',
      first: 50,
    }),
    probe('publish detail: diff', AuditPublishChangeDiffQuery, {
      rowId: targets.largestPublishChange,
    }),
    probe('item history', CollectionItemHistoryQuery, {
      itemId: targets.mostPublishedItem,
      first: 30,
    }),
    probe('audit: collection items', AdminAuditEventsQuery, {
      first: 50,
      desc: true,
      targetKind: 'collection_item',
    }),
    ...draftProbes(targets),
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

async function measure(api: Api, admin: SeedActor, entry: Probe) {
  const run = api.explainAs(admin)
  let best = Infinity
  let statements: ExplainedSql[] = []
  for (let i = 0; i < RUNS; i++) {
    const start = performance.now()
    statements = await run(entry.document, entry.variables as never)
    best = Math.min(best, performance.now() - start)
  }
  return {
    probe: entry.name,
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

const only = process.argv.slice(2)
const { rows } = await pool.query<Targets>(TARGETS_SQL)
const api = await createApi()
try {
  const results = []
  for (const entry of probes(rows[0]!).filter(
    ({ name }) => only.length === 0 || only.some((part) => name.includes(part)),
  )) {
    results.push(await measure(api, rows[0]!.admin, entry))
  }
  console.table(results)
} finally {
  await api.release()
}

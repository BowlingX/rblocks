import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import {
  ADMIN_ID,
  becomeAdmin,
  expectPgError,
  seedOauthClient,
} from '../helpers/admin.js'
import { deleteAssetNode, purgeAssetNode } from '../helpers/asset-tree.js'
import {
  actThrough,
  becomeAnonymous,
  becomeOwner,
  becomeUser,
  withRootDb,
} from '../helpers/pg-session.js'
import { becomePublisher, submitAndApplyDraft } from '../helpers/publish.js'
import {
  deleteContentNode,
  makePage,
  makeSymbol,
  makeTemplate,
  purgeContentNode,
} from '../helpers/restore.js'
import {
  beginAssetReplacement,
  processAssetUpload,
} from '../helpers/storage.js'
import {
  addSyncedSymbol,
  addTreeNode,
  createDocumentWithContent,
  createSyncedVariant,
  primeDefaultVariantCache,
} from '../helpers/tree.js'

interface EventRow extends Record<string, unknown> {
  id: string
  target_kind: string
  action: string
  audit_action: string | null
  target_id: string
  target_user_id: string | null
  target_client_id: string | null
  name: string | null
  slug_path: string | null
  node_type: string | null
  document_id: string | null
  variant_id: string | null
  node_id: string | null
  actor_user_id: string | null
  via_client_id: string | null
  audit_id: string | null
  publish_id: string | null
  summary: Record<string, unknown>
}

async function readEvents(
  client: PoolClient,
  where = 'true',
  params: unknown[] = [],
) {
  await becomeAdmin(client)
  const { rows } = await client.query<EventRow>(
    `select * from app_public.audit_events() where ${where}`,
    params,
  )
  return rows
}

async function asPublisher(client: PoolClient) {
  await becomeOwner(client)
  await becomePublisher(client)
}

async function applyDraftAndAudit(client: PoolClient) {
  await asPublisher(client)
  return submitAndApplyDraft(client, { audit: true })
}

async function beginUpload(client: PoolClient) {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_private.begin_asset_upload(null, 'photo.png', 'Photo', 'photo.png', 'image/png', 'image', 'png', 50, 'a0', 3600, 20)`,
  )
  return rows[0]!.id
}

async function seedUploadedAsset(client: PoolClient) {
  const assetId = await beginUpload(client)
  await processAssetUpload(client, assetId, 50)
  return assetId
}

async function addTemplateFolder(
  client: PoolClient,
  name: string,
  orderIndex: string,
) {
  await client.query(
    `select app_public.add_template_node(null, $1, 'folder', null, $2, $1)`,
    [name, orderIndex],
  )
}

describe('audit timeline', () => {
  describe('access', () => {
    test('is hidden without audit_read', () =>
      withRootDb(async (client) => {
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )
        await expectPgError(
          client,
          'select id from app_public.audit_event',
          [],
          '42501',
        )
        await expectPgError(
          client,
          'select id from app_public.audit_events()',
          [],
          '42501',
        )
        await becomeAnonymous(client)
        await expectPgError(
          client,
          'select id from app_public.audit_events()',
          [],
          '42501',
        )
      }))

    test('every audit action maps to a timeline action', () =>
      withRootDb(async (client) => {
        await becomeOwner(client)
        const { rows } = await client.query<{ enumlabel: string }>(
          `select enumlabel from pg_enum
           where enumtypid = 'app_public.audit_action'::regtype
             and app_private.audit_event_action(enumlabel::app_public.audit_action) is null`,
        )
        expect(rows).toEqual([])
      }))
  })

  describe('template events', () => {
    test('direct edits become template events with node ids and labels', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        const { rows: folders } = await client.query<{ id: string }>(
          `select id from app_public.add_template_node(null, 'layouts', 'folder', null, 'a0', 'Layouts')`,
        )
        const folderId = folders[0]!.id
        await client.query(
          `select app_public.rename_template_node_slug($1, 'layout')`,
          [folderId],
        )
        await client.query(`select app_public.delete_template_node($1)`, [
          folderId,
        ])

        const events = await readEvents(
          client,
          `target_kind = 'template' and target_id = $1`,
          [folderId],
        )
        expect(
          events.map((e) => [e.action, e.audit_action, e.actor_user_id]),
        ).toEqual([
          ['deleted', 'TEMPLATE_DELETED', 'test-user-id-000'],
          ['renamed', 'TEMPLATE_RENAMED', 'test-user-id-000'],
          ['created', 'TEMPLATE_CREATED', 'test-user-id-000'],
        ])
        expect(events[0]).toMatchObject({
          node_id: folderId,
          name: 'Layouts',
        })
      }))
  })

  describe('asset events', () => {
    test('upload completion is attributed to the uploader and metadata edits to the editor', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        const assetId = await seedUploadedAsset(client)
        await becomeOwner(client)
        await becomeUser(client, 'editor-2', 'editor2@test.com', 'Editor Two')
        await client.query(
          `select app_public.update_asset_metadata($1, 'A photo', '{sunset}', '{}')`,
          [assetId],
        )
        await becomeOwner(client)
        await client.query(
          `select app_private.set_asset_classification($1, 'seeded', '{tag}', 'p', 'm', 'completed')`,
          [assetId],
        )

        const events = await readEvents(
          client,
          `target_kind = 'asset' and target_id = $1`,
          [assetId],
        )
        expect(
          events.map((e) => [e.action, e.audit_action, e.actor_user_id]),
        ).toEqual([
          ['updated', 'ASSET_METADATA_UPDATED', 'editor-2'],
          ['uploaded', 'ASSET_UPLOADED', 'test-user-id-000'],
        ])
        expect(events[1]).toMatchObject({
          node_id: null,
          asset_id: assetId,
          name: 'photo.png',
          node_type: 'asset',
        })
      }))

    test('replacing the file and restoring a version are attributed to who did them', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        const assetId = await seedUploadedAsset(client)
        await becomeUser(client, 'editor-2', 'editor2@test.com', 'Editor Two')
        await processAssetUpload(
          client,
          await beginAssetReplacement(client, assetId, 'new.png'),
        )
        await becomeUser(client)
        await client.query(
          `select app_public.restore_asset_version(v.id)
           from app_public.asset_version v where v.asset_id = $1 and v.version = 1`,
          [assetId],
        )
        await becomeOwner(client)

        const events = await readEvents(
          client,
          `target_kind = 'asset' and target_id = $1`,
          [assetId],
        )
        expect(
          events.map((e) => [
            e.action,
            e.audit_action,
            e.actor_user_id,
            e.name,
          ]),
        ).toEqual([
          [
            'restored',
            'ASSET_VERSION_RESTORED',
            'test-user-id-000',
            'photo.png',
          ],
          ['replaced', 'ASSET_REPLACED', 'editor-2', 'new.png'],
          ['uploaded', 'ASSET_UPLOADED', 'test-user-id-000', 'photo.png'],
        ])
      }))

    test('a watermark-only edit is audited', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        const assetId = await seedUploadedAsset(client)
        await becomeUser(client)
        const { rows } = await client.query(
          `select caption, watermark, watermark_position
           from app_public.update_asset_metadata($1, null, '{}', '{}', 'Dusk', true, 'se')`,
          [assetId],
        )
        expect(rows).toEqual([
          { caption: 'Dusk', watermark: true, watermark_position: 'se' },
        ])
        await becomeOwner(client)

        const events = await readEvents(
          client,
          `target_kind = 'asset' and target_id = $1`,
          [assetId],
        )
        expect(events.map((e) => e.audit_action)).toContain(
          'ASSET_METADATA_UPDATED',
        )
      }))

    test('deleting a trashed asset permanently is a purged event that keeps its name', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        const assetId = await seedUploadedAsset(client)
        await becomeUser(client)
        const { rows } = await client.query<{ id: string }>(
          `select id from app_public.asset_tree where asset_id = $1`,
          [assetId],
        )
        const nodeId = rows[0]!.id
        await deleteAssetNode(client, nodeId)
        await purgeAssetNode(client, nodeId)
        await becomeOwner(client)

        const events = await readEvents(
          client,
          `target_kind = 'asset' and node_id = $1`,
          [nodeId],
        )
        expect(events[0]).toMatchObject({
          action: 'purged',
          audit_action: 'ASSET_PURGED',
          name: 'Photo',
          node_type: 'asset',
          actor_user_id: 'test-user-id-000',
        })
      }))
  })

  describe('content trash events', () => {
    test('deleting a trashed page, symbol or template permanently is a purged event that keeps its name', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        const page = await makePage(client, 'purged-page', 'Purged page')
        const symbol = await makeSymbol(client, 'purged-symbol', {
          name: 'Purged symbol',
        })
        const template = await makeTemplate(client, 'purged-template', {
          name: 'Purged template',
        })
        await deleteContentNode(client, 'document', page.nodeId)
        await deleteContentNode(client, 'symbol', symbol.nodeId)
        await deleteContentNode(client, 'template', template.nodeId)
        await purgeContentNode(client, 'document', page.nodeId)
        await purgeContentNode(client, 'symbol', symbol.nodeId)
        await purgeContentNode(client, 'template', template.nodeId)
        await becomeOwner(client)

        const events = await readEvents(
          client,
          `action = 'purged' and node_id = any($1::uuid[])`,
          [[page.nodeId, symbol.nodeId, template.nodeId]],
        )
        expect(
          events
            .map((e) => [e.target_kind, e.audit_action, e.name, e.document_id])
            .toSorted(),
        ).toEqual([
          ['page', 'PAGE_PURGED', 'Purged page', page.documentId],
          ['symbol', 'SYMBOL_PURGED', 'Purged symbol', symbol.documentId],
          [
            'template',
            'TEMPLATE_PURGED',
            'Purged template',
            template.documentId,
          ],
        ])

        const { rows: byDocument } = await client.query(
          `select target_kind from app_public.audit_events(p_document_id => $1, p_action => 'purged')`,
          [page.documentId],
        )
        expect(byDocument).toEqual([{ target_kind: 'page' }])
        const { rows: byTarget } = await client.query(
          `select target_kind from app_public.audit_events(p_target_id => $1, p_action => 'purged')`,
          [symbol.nodeId],
        )
        expect(byTarget).toEqual([{ target_kind: 'symbol' }])
      }))
  })

  describe('variant events', () => {
    test('explicit variant changes are audited, the implicit baseline is not', () =>
      withRootDb(async (client) => {
        await asPublisher(client)
        const documentId = await createDocumentWithContent(client, 'content')
        const { rows } = await client.query<{ id: string }>(
          `select id from app_public.create_document_variant($1, 'Summer', null, null, null, 'a1')`,
          [documentId],
        )
        const variantId = rows[0]!.id
        await client.query(
          `select app_public.update_document_variant_settings($1, 'Summer sale')`,
          [variantId],
        )
        await client.query(`select app_public.delete_document_variant($1)`, [
          variantId,
        ])

        const events = await readEvents(
          client,
          `target_kind = 'variant' and document_id = $1`,
          [documentId],
        )
        expect(events.map((e) => [e.action, e.target_id, e.name])).toEqual([
          ['deleted', variantId, 'Summer sale'],
          ['updated', variantId, 'Summer sale'],
          ['created', variantId, 'Summer'],
        ])
        expect(events[1]!.summary).toMatchObject({
          previousDisplayName: 'Summer',
        })
      }))
  })

  describe('acting client', () => {
    test('names the connector a user acted through, never a first-party session or a machine acting as itself', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        await actThrough(client, 'connector-a')
        await addTemplateFolder(client, 'via-connector', 'a0')
        await becomeOwner(client)
        await becomeUser(client)
        await addTemplateFolder(client, 'first-party', 'a1')
        await seedOauthClient(client, 'importer', ['client_credentials'])
        await becomeUser(client, 'importer', 'importer@machine.invalid')
        await client.query(
          `select set_config('jwt.claims.permissions', 'content_read content_write', true)`,
        )
        await actThrough(client, 'importer')
        await addTemplateFolder(client, 'machine', 'a2')

        const events = await readEvents(client, `target_kind = 'template'`)
        expect(
          Object.fromEntries(
            events.map((e) => [e.name, [e.actor_user_id, e.via_client_id]]),
          ),
        ).toEqual({
          'via-connector': ['test-user-id-000', 'connector-a'],
          'first-party': ['test-user-id-000', null],
          machine: ['importer', null],
        })
      }))

    test('keeps the author and the submitter clients through a publish the worker applies without claims', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        await actThrough(client, 'author-app')
        const node = await addTreeNode(client, null, 'via-page')
        await primeDefaultVariantCache(client, node.document_id!, {
          hash: 'via-page',
        })
        await asPublisher(client)
        await actThrough(client, 'publisher-app')
        const { publishId } = await submitAndApplyDraft(client, {
          audit: true,
          applyAsWorker: true,
        })

        const events = await readEvents(client, `publish_id = $1`, [publishId])
        expect(
          events.map((e) => [e.target_kind, e.action, e.via_client_id]),
        ).toEqual([
          ['publish', 'publish_applied', 'publisher-app'],
          ['page', 'published', 'publisher-app'],
          ['page', 'created', 'author-app'],
        ])
      }))

    test('keeps the uploader client when the worker finishes the upload', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        await actThrough(client, 'connector-a')
        const assetId = await seedUploadedAsset(client)

        const events = await readEvents(
          client,
          `target_kind = 'asset' and target_id = $1`,
          [assetId],
        )
        expect(events.map((e) => [e.action, e.via_client_id])).toEqual([
          ['uploaded', 'connector-a'],
        ])
      }))

    test('remembers the name of a deleted client the timeline still refers to', () =>
      withRootDb(async (client) => {
        await seedOauthClient(client, 'connector-a')
        await seedOauthClient(client, 'unused')
        await becomeUser(client)
        await actThrough(client, 'connector-a')
        await addTemplateFolder(client, 'via-connector', 'a0')
        await becomeOwner(client)
        await client.query(
          `delete from app_auth."oauthClient" where "clientId" in ('connector-a', 'unused')`,
        )

        await becomeAdmin(client)
        const { rows } = await client.query<{ name: string | null }>(
          `select (app_public.audit_event_via_client(e)).name
             from app_public.audit_events() e where e.target_kind = 'template'`,
        )
        expect(rows).toEqual([{ name: 'connector-a' }])
        await becomeOwner(client)
        const remembered = await client.query<{ client_id: string }>(
          `select client_id from app_private.deleted_oauth_client order by client_id`,
        )
        expect(remembered.rows).toEqual([{ client_id: 'connector-a' }])
      }))

    test('remembers a client whose upload the worker has yet to finish', () =>
      withRootDb(async (client) => {
        await seedOauthClient(client, 'connector-b')
        await becomeUser(client)
        await actThrough(client, 'connector-b')
        await beginUpload(client)
        await becomeOwner(client)
        await client.query(
          `delete from app_auth."oauthClient" where "clientId" = 'connector-b'`,
        )

        const { rows } = await client.query<{ client_id: string }>(
          `select client_id from app_private.deleted_oauth_client`,
        )
        expect(rows).toEqual([{ client_id: 'connector-b' }])
      }))
  })

  describe('consent events', () => {
    async function seedClientAndUser(client: PoolClient) {
      await becomeOwner(client)
      await client.query(
        `insert into app_auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
         values ('consenter', 'Consenter', 'consenter@test.com', true, 'user', now(), now())`,
      )
      await client.query(
        `insert into app_auth."oauthClient" (id, "clientId", name, "redirectUris", "grantTypes", scopes, "createdAt", "updatedAt")
         values ('agent', 'agent', 'Agent', '[]'::jsonb, '["authorization_code"]'::jsonb, '["content:read"]'::jsonb, now(), now())`,
      )
    }

    test('granting, widening and revoking a consent are attributed to the user', () =>
      withRootDb(async (client) => {
        await seedClientAndUser(client)
        await client.query(
          `insert into app_auth."oauthConsent" (id, "clientId", "userId", scopes)
           values ('c1', 'agent', 'consenter', '["content:read"]'::jsonb)`,
        )
        await client.query(
          `update app_auth."oauthConsent" set "updatedAt" = now() where id = 'c1'`,
        )
        await client.query(
          `update app_auth."oauthConsent" set scopes = '["content:read","asset:read"]'::jsonb where id = 'c1'`,
        )
        await client.query(
          `delete from app_auth."oauthConsent" where id = 'c1'`,
        )

        const events = await readEvents(
          client,
          `target_id = 'agent' and audit_action::text like 'OAUTH_CONSENT_%'`,
        )
        expect(
          events.map((e) => [e.action, e.actor_user_id, e.target_kind, e.name]),
        ).toEqual([
          ['consent_revoked', 'consenter', 'oauth_client', 'Agent'],
          ['consent_granted', 'consenter', 'oauth_client', 'Agent'],
          ['consent_granted', 'consenter', 'oauth_client', 'Agent'],
        ])
        expect(events[1]).toMatchObject({
          target_user_id: 'consenter',
          target_client_id: 'agent',
          summary: {
            scopes: ['content:read', 'asset:read'],
            previousScopes: ['content:read'],
          },
        })
      }))

    test('cascaded consent deletions are not audited and do not block the deletion', () =>
      withRootDb(async (client) => {
        await seedClientAndUser(client)
        await client.query(
          `insert into app_auth."oauthConsent" (id, "clientId", "userId", scopes)
           values ('c1', 'agent', 'consenter', '["content:read"]'::jsonb)`,
        )
        await client.query(`delete from app_auth."user" where id = 'consenter'`)
        const events = await readEvents(
          client,
          `audit_action = 'OAUTH_CONSENT_REVOKED'`,
        )
        expect(events).toEqual([])
      }))
  })

  describe('publish events', () => {
    test('an applied publish yields a publish event and per-page events sharing its audit row', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        const node = await addTreeNode(client, null, 'about')
        await primeDefaultVariantCache(client, node.document_id!, {
          hash: 'about',
        })
        await asPublisher(client)
        const { publishId, auditId } = await applyDraftAndAudit(client)

        const events = await readEvents(client, `publish_id = $1`, [publishId])
        expect(events.map((e) => [e.target_kind, e.action])).toEqual([
          ['publish', 'publish_applied'],
          ['page', 'published'],
          ['page', 'created'],
        ])
        expect(events[0]).toMatchObject({
          actor_user_id: 'pub-user',
          audit_id: auditId,
          target_id: publishId,
        })
        expect(events[1]).toMatchObject({
          actor_user_id: 'pub-user',
          audit_id: auditId,
          document_id: node.document_id,
          node_id: node.id,
          name: 'about',
          slug_path: 'about',
          node_type: 'document',
          summary: { variantName: 'Default' },
        })
        expect(events[2]).toMatchObject({
          target_id: node.id,
          node_id: node.id,
          audit_action: null,
        })
      }))

    test('a content event keeps its variant name after the variant is deleted', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        const node = await addTreeNode(client, null, 'about')
        const documentId = node.document_id!
        await primeDefaultVariantCache(client, documentId, { hash: 'about' })
        const summerId = await createSyncedVariant(client, documentId, 'Summer')
        const { publishId } = await applyDraftAndAudit(client)
        await client.query(`select app_public.delete_document_variant($1)`, [
          summerId,
        ])

        const events = await readEvents(
          client,
          `publish_id = $1 and variant_id = $2`,
          [publishId, summerId],
        )
        expect(events.map((e) => e.summary['variantName'])).toEqual(['Summer'])
      }))

    test('deleting a symbol yields a deleted symbol event with its last name', () =>
      withRootDb(async (client) => {
        await asPublisher(client)
        const { id: nodeId, document_id: symbolId } = await addSyncedSymbol(
          client,
          'Header',
          'header',
        )
        await applyDraftAndAudit(client)
        await asPublisher(client)
        await client.query(`select app_public.delete_symbol_node($1)`, [nodeId])
        const { publishId } = await applyDraftAndAudit(client)

        const events = await readEvents(
          client,
          `publish_id = $1 and target_kind = 'symbol'`,
          [publishId],
        )
        expect(events.map((e) => [e.action, e.name])).toEqual([
          ['deleted', 'Header'],
        ])
        expect(events[0]).toMatchObject({
          target_id: nodeId,
          document_id: symbolId,
        })

        const published = await readEvents(
          client,
          `target_kind = 'symbol' and action = 'published' and document_id = $1`,
          [symbolId],
        )
        expect(published.map((e) => [e.name, e.node_id])).toEqual([
          ['Header', nodeId],
        ])
      }))

    test('a page created in the draft is an event before it is published', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        const node = await addTreeNode(client, null, 'draft-only')
        const events = await readEvents(
          client,
          `target_kind = 'page' and node_id = $1`,
          [node.id],
        )
        expect(
          events.map((e) => [e.action, e.actor_user_id, e.audit_id]),
        ).toEqual([['created', 'test-user-id-000', null]])
        expect(events[0]).toMatchObject({
          name: 'draft-only',
          summary: { draft: true },
        })
      }))

    test('creating and deleting a page in the same draft yields both events', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        const node = await addTreeNode(client, null, 'short-lived')
        await becomeOwner(client)
        await becomeUser(client, 'editor-2', 'editor2@test.com', 'Editor Two')
        await client.query(`select app_public.delete_tree_node($1)`, [node.id])

        const events = await readEvents(
          client,
          `target_kind = 'page' and node_id = $1`,
          [node.id],
        )
        expect(events.map((e) => [e.action, e.actor_user_id, e.name])).toEqual([
          ['deleted', 'editor-2', 'short-lived'],
          ['created', 'test-user-id-000', 'short-lived'],
        ])
        expect(events[0]!.summary).toEqual({ draft: true })
        expect(events[0]!.publish_id).toBe(events[1]!.publish_id)
      }))

    test('creating and deleting a symbol in the same draft yields both events', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        const symbolId = (
          await client.query<{ id: string }>(`select uuidv7() as id`)
        ).rows[0]!.id
        const { rows } = await client.query<{ id: string }>(
          `select id from app_public.create_symbol_with_document($1, 'data'::bytea, 'Teaser', 'teaser')`,
          [symbolId],
        )
        await client.query(`select app_public.delete_symbol_node($1)`, [
          rows[0]!.id,
        ])
        const events = await readEvents(
          client,
          `target_kind = 'symbol' and node_id = $1`,
          [rows[0]!.id],
        )
        expect(
          events.map((e) => [e.action, e.name, e.document_id]).toSorted(),
        ).toEqual([
          ['created', 'Teaser', symbolId],
          ['deleted', 'Teaser', symbolId],
        ])
      }))

    test('filters narrow the timeline and paging order is newest first', () =>
      withRootDb(async (client) => {
        await becomeUser(client)
        const node = await addTreeNode(client, null, 'filtered')
        await primeDefaultVariantCache(client, node.document_id!, {
          hash: 'filtered',
        })
        await asPublisher(client)
        await applyDraftAndAudit(client)
        await becomeAdmin(client)

        const byDocument = await client.query<EventRow>(
          `select * from app_public.audit_events(p_document_id => $1)`,
          [node.document_id],
        )
        expect(byDocument.rows.map((e) => e.action)).toEqual([
          'published',
          'created',
        ])

        const byKindAndActor = await client.query<EventRow>(
          `select * from app_public.audit_events(
             p_target_kind => 'page', p_action => 'created', p_actor_user_id => 'test-user-id-000')`,
        )
        expect(byKindAndActor.rows.map((e) => e.target_id)).toEqual([node.id])

        const future = await client.query<EventRow>(
          `select id from app_public.audit_events(p_from => now() + interval '1 hour')`,
        )
        expect(future.rows).toEqual([])

        const byAction = await client.query<EventRow>(
          `select * from app_public.audit_events(p_sort => 'action', p_desc => false)`,
        )
        expect(byAction.rows.map((e) => e.action)).toEqual([
          'created',
          'published',
          'publish_applied',
        ])

        const byActor = await client.query<{ name: string | null }>(
          `select (select up.name from app_public.user_profile up where up.id = e.actor_user_id) as name
           from app_public.audit_events(p_sort => 'actor', p_desc => false) e`,
        )
        const names = byActor.rows.map((row) => row.name)
        expect(names).toEqual(names.toSorted())
        expect(new Set(names).size).toBeGreaterThan(1)

        const { rows: all } = await client.query<{
          occurred_at: Date
          id: string
        }>(`select occurred_at, id from app_public.audit_events()`)
        const sorted = all.toSorted(
          (a, b) =>
            b.occurred_at.getTime() - a.occurred_at.getTime() ||
            b.id.localeCompare(a.id),
        )
        expect(all).toEqual(sorted)
      }))
  })

  test('admin actions carry the actor and target labels', () =>
    withRootDb(async (client) => {
      await becomeOwner(client)
      await client.query(
        `insert into app_auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
         values ('member', 'Member', 'member@test.com', true, 'user', now(), now())`,
      )
      await becomeAdmin(client)
      await client.query(
        `select app_public.set_user_role('member', 'publisher')`,
      )
      const events = await readEvents(
        client,
        `target_kind = 'user' and target_id = 'member'`,
      )
      expect(events[0]).toMatchObject({
        action: 'role_changed',
        actor_user_id: ADMIN_ID,
        name: 'Member',
        target_user_id: 'member',
        summary: {
          previousRole: 'user',
          role: 'publisher',
          email: 'member@test.com',
        },
      })
    }))

  test('user events keep the email once the user row is gone', () =>
    withRootDb(async (client) => {
      await becomeOwner(client)
      await client.query(
        `insert into app_auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
         values ('leaver', 'Leaver', 'leaver@test.com', true, 'user', now(), now())`,
      )
      await becomeAdmin(client)
      await client.query(
        `select app_public.set_user_role('leaver', 'publisher')`,
      )
      await client.query(`select app_public.delete_user('leaver')`)
      const events = await readEvents(
        client,
        `target_kind = 'user' and target_id = 'leaver' order by action`,
      )
      expect(events.map((e) => [e.action, e.name, e.summary])).toEqual([
        ['deleted', 'Leaver', { name: 'Leaver', email: 'leaver@test.com' }],
        [
          'role_changed',
          'Leaver',
          {
            name: 'Leaver',
            email: 'leaver@test.com',
            previousRole: 'user',
            role: 'publisher',
          },
        ],
      ])
    }))
})

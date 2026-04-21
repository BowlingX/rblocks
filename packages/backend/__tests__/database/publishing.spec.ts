import { describe, expect, test } from 'vitest'

import { becomeUser, withRootDb, withUser } from '../helpers/utils.js'

describe('publishing', () => {
  describe('publish_document', () => {
    test('publisher can publish a document', () =>
      withRootDb(async (client) => {
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning *`,
          [Buffer.from('content')],
        )

        const {
          rows: [published],
        } = await client.query(
          `select * from app_public.publish_document($1)`,
          [doc.id],
        )

        expect(published.status).toBe('pending')
        expect(published.published_by).toBe('pub-user')
      }))

    test('admin can publish a document', () =>
      withRootDb(async (client) => {
        await becomeUser(
          client,
          'admin-user',
          'admin@test.com',
          'Admin',
          'admin',
        )

        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning *`,
          [Buffer.from('content')],
        )

        const {
          rows: [published],
        } = await client.query(
          `select * from app_public.publish_document($1)`,
          [doc.id],
        )

        expect(published.status).toBe('pending')
      }))

    test('regular user cannot publish', () =>
      withUser(async (client) => {
        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning *`,
          [Buffer.from('content')],
        )

        await expect(
          client.query(`select * from app_public.publish_document($1)`, [
            doc.id,
          ]),
        ).rejects.toThrow('Permission denied')
      }))

    test('creates publish history record', () =>
      withRootDb(async (client) => {
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning *`,
          [Buffer.from('content')],
        )

        await client.query(`select * from app_public.publish_document($1)`, [
          doc.id,
        ])

        const { rows } = await client.query(
          `select * from app_public.document_publish_history where document_id = $1`,
          [doc.id],
        )

        expect(rows).toHaveLength(1)
        expect(rows[0].action).toBe('publish')
        expect(rows[0].status).toBe('pending')
        expect(rows[0].published_by).toBe('pub-user')
      }))

    test('concurrent publish guard - second pending replaces first', () =>
      withRootDb(async (client) => {
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning *`,
          [Buffer.from('v1')],
        )

        await client.query(`select * from app_public.publish_document($1)`, [
          doc.id,
        ])

        await client.query(
          `update app_public.document set data = $1 where id = $2`,
          [Buffer.from('v2'), doc.id],
        )

        await client.query(`select * from app_public.publish_document($1)`, [
          doc.id,
        ])

        const { rows } = await client.query(
          `select * from app_public.document_publish_history
           where document_id = $1 and status = 'pending'`,
          [doc.id],
        )

        expect(rows).toHaveLength(1)
        expect(rows[0].data.toString()).toBe('v2')
      }))
  })

  describe('unpublish_document', () => {
    test('clears published data and resets status', () =>
      withRootDb(async (client) => {
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning *`,
          [Buffer.from('content')],
        )

        await client.query(
          `update app_public.document set status = 'published', published_data = '{}', published_at = now() where id = $1`,
          [doc.id],
        )

        const {
          rows: [unpublished],
        } = await client.query(
          `select * from app_public.unpublish_document($1)`,
          [doc.id],
        )

        expect(unpublished.status).toBe('draft')
        expect(unpublished.published_data).toBeNull()
        expect(unpublished.published_at).toBeNull()
      }))
  })

  describe('schedule_document', () => {
    test('sets scheduled_at', () =>
      withRootDb(async (client) => {
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning *`,
          [Buffer.from('content')],
        )

        const future = new Date(Date.now() + 3600000)
        const {
          rows: [scheduled],
        } = await client.query(
          `select * from app_public.schedule_document($1, $2)`,
          [doc.id, future],
        )

        expect(scheduled.scheduled_at).toBeDefined()
      }))
  })

  describe('status auto-update trigger', () => {
    test('sets status to changed when published document data is updated', () =>
      withRootDb(async (client) => {
        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning *`,
          [Buffer.from('original')],
        )

        await client.query(
          `update app_public.document set status = 'published' where id = $1`,
          [doc.id],
        )

        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        const {
          rows: [updated],
        } = await client.query(
          `update app_public.document set data = $1 where id = $2 returning *`,
          [Buffer.from('modified'), doc.id],
        )

        expect(updated.status).toBe('changed')
      }))

    test('does not change status for draft documents', () =>
      withUser(async (client) => {
        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning *`,
          [Buffer.from('original')],
        )

        const {
          rows: [updated],
        } = await client.query(
          `update app_public.document set data = $1 where id = $2 returning *`,
          [Buffer.from('modified'), doc.id],
        )

        expect(updated.status).toBe('draft')
      }))
  })

  describe('worker job scheduling', () => {
    test('publish creates a graphile_worker job', () =>
      withRootDb(async (client) => {
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning *`,
          [Buffer.from('content')],
        )

        await client.query(`select * from app_public.publish_document($1)`, [
          doc.id,
        ])

        await client.query('RESET role')
        const { rows: jobs } = await client.query(
          `select * from graphile_worker.jobs
           where task_identifier = 'publishDocument'
           and key = 'publish:' || $1`,
          [doc.id],
        )

        expect(jobs).toHaveLength(1)
        expect(jobs[0].queue_name).toBe('publish')
      }))

    test('second publish replaces the worker job via job_key', () =>
      withRootDb(async (client) => {
        await becomeUser(
          client,
          'pub-user',
          'pub@test.com',
          'Publisher',
          'publisher',
        )

        const {
          rows: [doc],
        } = await client.query(
          `insert into app_public.document (data) values ($1) returning *`,
          [Buffer.from('v1')],
        )

        await client.query(`select * from app_public.publish_document($1)`, [
          doc.id,
        ])
        await client.query(
          `update app_public.document set data = $1 where id = $2`,
          [Buffer.from('v2'), doc.id],
        )
        await client.query(`select * from app_public.publish_document($1)`, [
          doc.id,
        ])

        await client.query('RESET role')
        const { rows: jobs } = await client.query(
          `select * from graphile_worker.jobs
           where task_identifier = 'publishDocument'
           and key = 'publish:' || $1`,
          [doc.id],
        )

        expect(jobs).toHaveLength(1)
      }))
  })
})

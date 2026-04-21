import { describe, expect, test } from 'vitest'

import { withAnonymous, withRootDb, withUser } from '../helpers/utils.js'

describe('app_public.document', () => {
  test('authenticated user can insert and select documents', () =>
    withUser(async (client) => {
      const { rows: inserted } = await client.query(
        `INSERT INTO app_public.document (data) VALUES ($1) RETURNING id, data`,
        [Buffer.from('test-data')],
      )
      expect(inserted).toHaveLength(1)
      expect(inserted[0].id).toBeDefined()

      const { rows: selected } = await client.query(
        'SELECT id, data FROM app_public.document WHERE id = $1',
        [inserted[0].id],
      )
      expect(selected).toHaveLength(1)
      expect(selected[0].data.toString()).toBe('test-data')
    }))

  test('document has created_at and updated_at timestamps', () =>
    withRootDb(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO app_public.document (data) VALUES ($1) RETURNING created_at, updated_at`,
        [Buffer.from('ts-test')],
      )
      expect(rows[0].created_at).toBeInstanceOf(Date)
      expect(rows[0].updated_at).toBeInstanceOf(Date)
    }))

  test('anonymous user can only see published documents', () =>
    withAnonymous(async (client) => {
      const { rows } = await client.query(
        'SELECT count(*)::int FROM app_public.document',
      )
      expect(rows[0].count).toBe(0)
    }))
})

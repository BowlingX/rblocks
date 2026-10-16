import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

import type { CollectionClient } from './client.js'
import type { CollectionItem } from './types.js'

import {
  CsvImportError,
  csvItems,
  csvRows,
  exportCsv,
  importCsv,
} from './csv.js'

const events = defineCollection({
  name: 'events',
  titleField: 'title',
  fields: z.object({
    title: field.string(),
    seats: field.number().optional(),
    online: field.boolean(),
    tags: field.array(field.string()),
    seo: field.object({ slug: field.string() }),
    body: field.richtext(),
  }),
})

async function* chunks<T>(...parts: T[]) {
  yield* parts
}

async function collect<T>(iterable: AsyncIterable<T>) {
  const values: T[] = []
  for await (const value of iterable) values.push(value)
  return values
}

const header = '$id,title,seats,online,tags,seo.slug,body,color'
const launch = 'x,Launch,40,yes,a|b,launch,"Hello\nWorld",red'

describe('csv', () => {
  it('splits rows across chunks, keeping quoted cells and split characters whole', async () => {
    const encode = (text: string) => new TextEncoder().encode(text)
    const umlauts = encode('ü;ö\n')
    const rows = await collect(
      csvRows()(
        chunks(
          encode('a;b\n"x; ""'),
          encode('y""";"two\nli'),
          encode('nes"\r\n\n'),
          umlauts.slice(0, 1),
          umlauts.slice(1),
        ),
      ),
    )
    expect(rows).toEqual([
      ['a', 'b'],
      ['x; "y"', 'two\nlines'],
      ['ü', 'ö'],
    ])
  })

  it('validates rows into items by field', async () => {
    const unknown = vi.fn()
    const results = await collect(
      csvItems(events, { onUnknownColumns: unknown })(
        csvRows()(
          chunks([header, launch, 'y,Broken,many,no,,broken,,'].join('\n')),
        ),
      ),
    )

    expect(results[0]).toEqual({
      row: 1,
      item: {
        title: 'Launch',
        seats: 40,
        online: true,
        tags: ['a', 'b'],
        seo: { slug: 'launch' },
        body: {
          type: 'doc',
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] },
            { type: 'paragraph', content: [{ type: 'text', text: 'World' }] },
          ],
        },
      },
    })
    expect(results[1]).toMatchObject({
      row: 2,
      issues: expect.arrayContaining([
        expect.objectContaining({ path: ['seats'] }),
      ]),
    })
    expect(unknown).toHaveBeenCalledWith(['color'])
  })

  it('imports valid rows in batches and reports the others', async () => {
    const imported: unknown[][] = []
    const client = {
      collection: events,
      import: vi.fn(async (items: unknown[]) => {
        imported.push(items)
        return items.length
      }),
    } as unknown as CollectionClient<typeof events>
    const rows = [header, launch, launch, 'z,Broken,many,no,,b,,', launch]

    const result = await importCsv(client, chunks(rows.join('\n')), {
      batchSize: 2,
    })

    expect(imported.map((batch) => batch.length)).toEqual([2, 1])
    expect(result).toMatchObject({
      rows: 4,
      imported: 3,
      failedRows: 1,
      unknownColumns: ['color'],
    })
  })

  it('reports what a failed batch left imported', async () => {
    const client = {
      collection: events,
      import: vi
        .fn()
        .mockResolvedValueOnce(2)
        .mockRejectedValueOnce(new Error('offline')),
    } as unknown as CollectionClient<typeof events>
    const rows = [header, launch, launch, launch]

    const failure = await importCsv(client, chunks(rows.join('\n')), {
      batchSize: 2,
    }).catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(CsvImportError)
    expect(failure).toMatchObject({
      failedAtRow: 3,
      result: { imported: 2 },
      cause: new Error('offline'),
    })
  })

  it('exports items in a shape the import reads back', async () => {
    const item: CollectionItem<typeof events> = {
      id: 'id-1',
      revision: 1,
      status: 'draft',
      orderIndex: null,
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-02T00:00:00Z',
      publishedAt: null,
      tree: null,
      data: {
        title: 'Say "hi", world',
        online: false,
        tags: ['a', 'b|c'],
        seo: { slug: 'hi' },
        body: {
          type: 'doc',
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] },
          ],
        },
      },
    }
    const csv = (await collect(exportCsv(events, chunks(item)))).join('')

    expect(csv.split('\r\n')[0]).toBe(
      '$id,$createdAt,$updatedAt,title,seats,online,tags,seo.slug,body',
    )
    const [back] = await collect(csvItems(events)(csvRows()(chunks(csv))))
    expect(back).toEqual({ row: 1, item: item.data })
  })

  it('exports formula-like text so a spreadsheet keeps it as text, and imports it back unchanged', async () => {
    const titles = ['=HYPERLINK("x")', '@user', "'=quoted", '-5']
    const items = titles.map((title, index): CollectionItem<typeof events> => ({
      id: `id-${index}`,
      revision: 1,
      status: 'draft',
      orderIndex: null,
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-02T00:00:00Z',
      publishedAt: null,
      tree: null,
      data: {
        title,
        online: false,
        tags: ['a'],
        seo: { slug: 's' },
        body: { type: 'doc', content: [{ type: 'paragraph' }] },
      },
    }))
    const csv = (await collect(exportCsv(events, chunks(...items)))).join('')

    expect(
      csv
        .split('\r\n')
        .slice(1, 5)
        .map((row) => row.split(',')[3]),
    ).toEqual(['"\'=HYPERLINK(""x"")"', "'@user", "''=quoted", '-5'])
    const back = await collect(csvItems(events)(csvRows()(chunks(csv))))
    expect(back.map((entry) => 'item' in entry && entry.item.title)).toEqual(
      titles,
    )
  })
})

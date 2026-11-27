import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import type { CollectionClient } from '#content/collections/client.js'
import type { CollectionItem } from '#content/collections/types.js'

import { asset } from '#fields/asset/asset.js'
import { assetMarker } from '#fields/asset/helpers.js'
import { itemReference } from '#fields/reference/helpers.js'
import { reference } from '#fields/reference/reference.js'
import { type CollectionSchema, defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

import { exportCsv } from './export.js'
import { CsvImportError, importCsv } from './import.js'
import { csvItems } from './items.js'
import { csvRecords, csvRows } from './rows.js'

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
    cover: asset(),
    host: reference('people'),
  }),
})

const codes = defineCollection({
  name: 'codes',
  titleField: 'label',
  fields: z.object({
    code: field.string({ index: 'unique' }),
    label: field.string(),
    active: field.boolean(),
  }),
})

const importResult = (items: readonly unknown[]) => ({
  ids: items.map((_, index) => `id-${index}`),
  created: items.length,
  updated: 0,
  unchanged: 0,
})

async function* chunks<T>(...parts: T[]) {
  yield* parts
}

async function collect<T>(iterable: AsyncIterable<T>) {
  const values: T[] = []
  for await (const value of iterable) values.push(value)
  return values
}

const itemOf = <C extends CollectionSchema>(
  data: CollectionItem<C>['data'],
): CollectionItem<C> => ({
  id: 'id-1',
  revision: 1,
  status: 'draft',
  orderIndex: null,
  createdAt: '2026-10-01T00:00:00Z',
  updatedAt: '2026-10-02T00:00:00Z',
  publishedAt: null,
  tree: null,
  data,
})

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

  it('reads the records that ended in a part and keeps the rest for the next', () => {
    const first = csvRecords('a;b\n"x; ""y', {})
    expect(first).toEqual({
      records: [['a', 'b']],
      rest: '"x; ""y',
      delimiter: ';',
    })
    expect(csvRecords('"open\n', {})).toEqual({
      records: [],
      rest: '"open\n',
      delimiter: undefined,
    })
    expect(
      csvRecords(`${first.rest}""";two`, { delimiter: ';', last: true }),
    ).toEqual({ records: [['x; "y"', 'two']], rest: '', delimiter: ';' })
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
        cover: null,
        host: null,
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

  it('writes references as item ids and reads them back', async () => {
    const ada = '019a0000-0000-7000-8000-0000000000a1'
    const bob = '019a0000-0000-7000-8000-0000000000b2'
    const talks = defineCollection({
      name: 'talks',
      titleField: 'title',
      fields: z.object({
        title: field.string(),
        host: reference('people'),
        speakers: reference('people', { multiple: true }),
      }),
    })
    const item = itemOf<typeof talks>({
      title: 'Keynote',
      host: itemReference('people', ada),
      speakers: [itemReference('people', ada), itemReference('people', bob)],
    })
    const csv = (await collect(exportCsv(talks, chunks(item)))).join('')

    expect(csv.split('\r\n')[1]).toBe(
      `id-1,2026-10-01T00:00:00Z,2026-10-02T00:00:00Z,Keynote,${ada},${ada}|${bob}`,
    )
    const edited = `${csv}id-2,,,Keynote,${ada},${ada}||${bob}|\r\n`
    const back = await collect(csvItems(talks)(csvRows()(chunks(edited))))
    expect(back).toEqual([
      { row: 1, item: item.data },
      { row: 2, item: item.data },
    ])
  })

  it('imports valid rows in batches and reports the others', async () => {
    const imported: unknown[][] = []
    const client = {
      collection: events,
      import: vi.fn(async (items: unknown[]) => {
        imported.push(items)
        return importResult(items)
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
        .mockResolvedValueOnce(importResult([1, 2]))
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

  it('upserts on a unique key with the header fields, failing rows without a key or repeating one', async () => {
    const importFn = vi.fn(async (items: unknown[]) => ({
      ...importResult(items),
      created: 1,
      updated: 1,
    }))
    const client = {
      collection: codes,
      import: importFn,
    } as unknown as CollectionClient<typeof codes>
    const rows = ['code,label,$id', 'a,A,x', ',B,', 'a,C,', 'b,D,']

    const result = await importCsv(client, chunks(rows.join('\n')), {
      upsert: 'code',
    })

    expect(importFn).toHaveBeenCalledWith(
      [
        { code: 'a', label: 'A', active: false },
        { code: 'b', label: 'D', active: false },
      ],
      { upsert: 'code', fields: ['code', 'label'] },
    )
    expect(result).toMatchObject({
      imported: 2,
      created: 1,
      updated: 1,
      failedRows: 2,
      errors: [
        { row: 2, issues: [{ path: ['code'], message: expect.any(String) }] },
        {
          row: 3,
          issues: [{ path: ['code'], message: 'Repeats the key of row 1' }],
        },
      ],
    })
  })

  it('exports items in a shape the import reads back', async () => {
    const item = itemOf<typeof events>({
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
      cover: assetMarker('019a0000-0000-7000-8000-0000000000aa', 'image'),
      host: itemReference('people', '019a0000-0000-7000-8000-0000000000bb'),
    })
    const csv = (await collect(exportCsv(events, chunks(item)))).join('')

    expect(csv.split('\r\n')[0]).toBe(
      '$id,$createdAt,$updatedAt,title,seats,online,tags,seo.slug,body,cover,host',
    )
    const [back] = await collect(csvItems(events)(csvRows()(chunks(csv))))
    expect(back).toEqual({ row: 1, item: item.data })
  })

  it('exports a later part of a file without the header', async () => {
    const item = itemOf<typeof events>({
      title: 'Later',
      online: true,
      tags: [],
      seo: { slug: 'later' },
      body: { type: 'doc', content: [{ type: 'paragraph' }] },
      cover: null,
      host: null,
    })
    const whole = (await collect(exportCsv(events, chunks(item)))).join('')
    const part = (
      await collect(exportCsv(events, chunks(item), { header: false }))
    ).join('')

    expect(part).toBe(whole.slice(whole.indexOf('\r\n') + 2))
  })

  it('exports formula-like text so a spreadsheet keeps it as text, and imports it back unchanged', async () => {
    const titles = ['=HYPERLINK("x")', '@user', "'=quoted", '-5']
    const items = titles.map((title) =>
      itemOf<typeof events>({
        title,
        online: false,
        tags: ['a'],
        seo: { slug: 's' },
        body: { type: 'doc', content: [{ type: 'paragraph' }] },
        cover: null,
        host: null,
      }),
    )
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

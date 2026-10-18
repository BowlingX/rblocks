import { describe, expect, it } from 'vitest'

import { ResolveLinkTargetsQuery } from '#graphql/operations.js'
import { answer, recordingClient } from '#tools/__fixtures__/tool-harness.js'

import type { ResolvedLink } from './resolve-links.js'

import { linkedDoc as linked } from './__fixtures__/pm.js'
import { RESOLVE_CONCURRENCY } from './ops.js'
import {
  applyLinkResolutions,
  embeddedLinkRowIds,
  fetchLinkTargets,
} from './resolve-links.js'

const ROW_ID = crypto.randomUUID()
const TARGET: ResolvedLink = {
  documentId: crypto.randomUUID(),
  slugPath: 'about/team',
}

const storedMarker = {
  $link: true,
  id: TARGET.documentId,
  slugPath: TARGET.slugPath,
}

describe('embeddedLinkRowIds', () => {
  it('collects row ids from document links, deduped', () => {
    const value = {
      type: 'doc',
      content: [
        linked({ kind: 'document', document: ROW_ID }).content[0]!,
        linked({ kind: 'document', document: ROW_ID }).content[0]!,
      ],
    }
    expect(embeddedLinkRowIds(value)).toEqual([ROW_ID])
  })

  it('ignores kinds that need no page lookup', () => {
    expect(
      embeddedLinkRowIds(linked({ kind: 'external', href: 'https://x.dev' })),
    ).toEqual([])
    expect(
      embeddedLinkRowIds(linked({ kind: 'asset', asset: { id: ROW_ID } })),
    ).toEqual([])
  })

  it('ignores an already-stored marker', () => {
    expect(
      embeddedLinkRowIds(linked({ kind: 'document', document: storedMarker })),
    ).toEqual([])
  })
})

describe('applyLinkResolutions', () => {
  it('rewrites a row id into the stored marker', () => {
    const value = linked({ kind: 'document', document: ROW_ID })
    const links = new Map([[ROW_ID, TARGET]])

    expect(applyLinkResolutions(value, links)).toEqual([])
    const mark = value.content[0]!.content[0]!.marks[0]!
    expect(mark.attrs['document']).toEqual(storedMarker)
  })

  it('reports a row the lookup did not find', () => {
    const value = linked({ kind: 'document', document: ROW_ID })
    const problems = applyLinkResolutions(value, new Map())

    expect(problems.join(' ')).toContain('no page for row')
  })

  it('leaves an already-stored marker untouched', () => {
    const value = linked({ kind: 'document', document: storedMarker })

    expect(applyLinkResolutions(value, new Map())).toEqual([])
    const mark = value.content[0]!.content[0]!.marks[0]!
    expect(mark.attrs['document']).toEqual(storedMarker)
  })

  it('reports a document link carrying no row id at all', () => {
    const problems = applyLinkResolutions(
      linked({ kind: 'document', document: null }),
      new Map(),
    )
    expect(problems.join(' ')).toContain('no page row id')
  })
})

const row = (id: string) => ({
  __typename: 'PageNode' as const,
  rowId: id,
  documentId: crypto.randomUUID(),
  slugPath: `p/${id.slice(0, 4)}`,
})

const connection = (ids: string[]) => ({
  documentLinkTargets: { nodes: ids.map((id) => row(id)) },
})

describe('fetchLinkTargets', () => {
  it('resolves every row id in one request', async () => {
    const ids = [crypto.randomUUID(), crypto.randomUUID()]
    const client = recordingClient()
    client.queue(answer(ResolveLinkTargetsQuery, connection(ids)))

    const byRowId = await fetchLinkTargets(client.gql, ids)
    expect(client.sent).toHaveLength(1)
    expect([...byRowId.keys()].toSorted()).toEqual(ids.toSorted())
  })

  it('leaves a malformed id out of the lookup', async () => {
    const id = crypto.randomUUID()
    const client = recordingClient()
    client.queue(answer(ResolveLinkTargetsQuery, connection([id])))

    await fetchLinkTargets(client.gql, ['nope', id])
    expect(client.sent[0]?.variables).toEqual({ ids: [id] })
    expect((await fetchLinkTargets(client.gql, ['nope'])).size).toBe(0)
    expect(client.sent).toHaveLength(1)
  })

  it('splits past the batch field ceiling rather than being refused', async () => {
    const ids = Array.from({ length: 101 }, () => crypto.randomUUID())
    const client = recordingClient()
    client.queue(
      answer(ResolveLinkTargetsQuery, connection(ids.slice(0, 100))),
      answer(ResolveLinkTargetsQuery, connection(ids.slice(100))),
    )

    const byRowId = await fetchLinkTargets(client.gql, ids)
    expect(client.sent).toHaveLength(2)
    expect(byRowId.size).toBe(101)
  })

  it('keeps a few chunk requests in flight at once', async () => {
    const ids = Array.from({ length: 1000 }, () => crypto.randomUUID())
    let inFlight = 0
    let peak = 0
    const gql = (async () => {
      inFlight += 1
      peak = Math.max(peak, inFlight)
      await Promise.resolve()
      inFlight -= 1
      return connection([])
    }) as unknown as Parameters<typeof fetchLinkTargets>[0]

    await fetchLinkTargets(gql, ids)
    expect(peak).toBeLessThanOrEqual(RESOLVE_CONCURRENCY)
  })

  it('omits a row the server did not return', async () => {
    const ids = [crypto.randomUUID(), crypto.randomUUID()]
    const client = recordingClient()
    client.queue(answer(ResolveLinkTargetsQuery, connection([ids[0]!])))

    const byRowId = await fetchLinkTargets(client.gql, ids)
    expect(byRowId.has(ids[0]!)).toBe(true)
    expect(byRowId.has(ids[1]!)).toBe(false)
  })
})

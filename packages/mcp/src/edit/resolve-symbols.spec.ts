import { expect, it } from 'vitest'

import { SymbolDocumentQuery, VariantStampQuery } from '#graphql/operations.js'
import { answer, recordingClient } from '#tools/__fixtures__/tool-harness.js'

import { resolveSymbolRefs } from './resolve-symbols.js'

it('probes a symbol once however many ops reference it', async () => {
  const client = recordingClient()
  client.queue(
    answer(SymbolDocumentQuery, {
      symbolTrees: {
        nodes: [
          {
            __typename: 'Symbol',
            rowId: 's1',
            name: 'Footer',
            documentId: 'd1',
          },
        ],
      },
    }),
    answer(VariantStampQuery, {
      documentVariant: {
        rowId: 'd1',
        updatedAt: '2026-10-18T00:00:00Z',
        status: 'draft',
      },
    }),
  )
  const ref = { op: 'add_symbol_ref' as const, parent: 'root', symbol: 's1' }

  const { resolutions, problems } = await resolveSymbolRefs(client.gql, [
    ref,
    ref,
  ])

  expect(problems).toEqual([])
  expect([...resolutions]).toEqual([
    [0, 'd1'],
    [1, 'd1'],
  ])
  expect(client.sent).toHaveLength(2)
})

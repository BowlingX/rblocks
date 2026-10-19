import { GraphQLRequestError } from '@rblocks/core/cms'
import { beforeEach, expect, it } from 'vitest'

import {
  CreateDocumentVariantMutation,
  HighestVariantOrderQuery,
  ResolvePageQuery,
} from '#graphql/operations.js'
import { noPageRow } from '#tools/__fixtures__/rows.js'
import { STAMPS } from '#tools/__fixtures__/stamps.js'
import {
  answer,
  callTool,
  failure,
  recordingClient,
} from '#tools/__fixtures__/tool-harness.js'

import type { CreateVariantInput } from './create-variant.js'

import { registerCreateVariantTool } from './create-variant.js'

let client = recordingClient()

function createVariant(args: CreateVariantInput) {
  return callTool(
    (server) => registerCreateVariantTool(server, client.gql),
    args,
  )
}

const PAGE = answer(ResolvePageQuery, {
  documentTrees: {
    nodes: [{ rowId: 'r1', name: 'About', documentId: 'd1', ...STAMPS }],
  },
})

beforeEach(() => {
  client = recordingClient()
})

it('appends past the highest existing variant key', async () => {
  client.queue(
    PAGE,
    answer(HighestVariantOrderQuery, {
      documentVariants: { nodes: [{ orderIndex: 'a1' }] },
    }),
    answer(CreateDocumentVariantMutation, {
      createDocumentVariant: {
        result: {
          rowId: 'v2',
          displayName: 'Christmas',
          orderIndex: 'a2',
          startAt: null,
          endAt: null,
          status: 'draft',
        },
      },
    }),
  )

  const result = await createVariant({
    rowId: 'r1',
    displayName: 'Christmas',
  })

  expect(client.lastCall().variables['orderIndex']).toBe('a2')
  expect(client.lastCall().variables['startAt']).toBeNull()
  expect(client.lastCall().variables['endAt']).toBeNull()
  expect(result.structuredContent).toMatchObject({
    variantId: 'v2',
    displayName: 'Christmas',
    startAt: null,
    endAt: null,
    status: 'draft',
  })
})

it('forwards a schedule window and echoes it back', async () => {
  client.queue(
    PAGE,
    answer(HighestVariantOrderQuery, {
      documentVariants: { nodes: [{ orderIndex: 'a1' }] },
    }),
    answer(CreateDocumentVariantMutation, {
      createDocumentVariant: {
        result: {
          rowId: 'v2',
          displayName: 'Christmas',
          orderIndex: 'a2',
          startAt: '2026-12-01T12:00:00.000Z',
          endAt: '2026-12-24T12:00:00.000Z',
          status: 'draft',
        },
      },
    }),
  )

  const result = await createVariant({
    rowId: 'r1',
    displayName: 'Christmas',
    startAt: '2026-12-01T12:00:00.000Z',
    endAt: '2026-12-24T12:00:00.000Z',
  })

  expect(client.lastCall().variables['startAt']).toBe(
    '2026-12-01T12:00:00.000Z',
  )
  expect(client.lastCall().variables['endAt']).toBe('2026-12-24T12:00:00.000Z')
  expect(result.structuredContent).toMatchObject({
    startAt: '2026-12-01T12:00:00.000Z',
    endAt: '2026-12-24T12:00:00.000Z',
  })
})

it('rejects a window whose end is not after its start before any request', async () => {
  await expect(
    createVariant({
      rowId: 'r1',
      displayName: 'Backwards',
      startAt: '2026-12-24T12:00:00.000Z',
      endAt: '2026-12-01T12:00:00.000Z',
    }),
  ).rejects.toThrow(/endAt/u)
  expect(client.sent).toHaveLength(0)
})

it('rejects a non-ISO schedule instant', async () => {
  await expect(
    createVariant({
      rowId: 'r1',
      displayName: 'X',
      startAt: 'tomorrow' as never,
    }),
  ).rejects.toThrow(/invalid/iu)
  expect(client.sent).toHaveLength(0)
})

it('starts the key sequence when the highest cannot be read', async () => {
  client.queue(
    PAGE,
    answer(HighestVariantOrderQuery, {}),
    answer(CreateDocumentVariantMutation, {
      createDocumentVariant: {
        result: {
          rowId: 'v2',
          displayName: 'First',
          orderIndex: 'a0',
          startAt: null,
          endAt: null,
          status: 'draft',
        },
      },
    }),
  )

  await createVariant({ rowId: 'r1', displayName: 'First' })

  expect(client.lastCall().variables['orderIndex']).toBe('a0')
})

it('refuses a row that carries no document', async () => {
  client.queue(noPageRow())

  const result = await createVariant({ rowId: 'nope', displayName: 'X' })

  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toContain('kind')
})

it('names what to do once a document holds the most variants it can', async () => {
  client.queue(
    PAGE,
    answer(HighestVariantOrderQuery, {}),
    failure(
      new GraphQLRequestError('refused', 200, [
        {
          message: 'A document holds at most 100 variants.',
          code: 'VARIANT_LIMIT',
        },
      ]),
    ),
  )

  const result = await createVariant({ rowId: 'r1', displayName: 'X' })

  expect(result.content[0]!.text).toContain('update_variant')
})

import { beforeEach, describe, expect, it } from 'vitest'

import {
  UpdateDocumentVariantSettingsMutation,
  VariantSettingsQuery,
} from '#graphql/operations.js'
import {
  answer,
  callTool,
  recordingClient,
} from '#tools/__fixtures__/tool-harness.js'

import type { UpdateVariantInput } from './update-variant.js'

import { registerUpdateVariantTool } from './update-variant.js'

let client = recordingClient()

function updateVariant(args: UpdateVariantInput) {
  return callTool(
    (server) => registerUpdateVariantTool(server, client.gql),
    args,
  )
}

const DRAFT = answer(VariantSettingsQuery, {
  documentVariant: {
    rowId: 'v1',
    displayName: 'Campaign',
    orderIndex: 'a1',
    startAt: '2026-12-01T12:00:00.000Z',
    endAt: null,
    status: 'draft',
  },
})

beforeEach(() => {
  client = recordingClient()
})

describe('update_variant', () => {
  it('renames and extends the window, keeping omitted fields', async () => {
    client.queue(
      DRAFT,
      answer(UpdateDocumentVariantSettingsMutation, {
        updateDocumentVariantSettings: {
          result: {
            rowId: 'v1',
            displayName: 'Renamed',
            orderIndex: 'a1',
            startAt: '2026-12-01T12:00:00.000Z',
            endAt: '2026-12-24T12:00:00.000Z',
            status: 'draft',
          },
        },
      }),
    )

    const result = await updateVariant({
      variantId: 'v1',
      displayName: 'Renamed',
      endAt: '2026-12-24T12:00:00.000Z',
    })

    expect(client.lastCall().variables).toMatchObject({
      variantId: 'v1',
      displayName: 'Renamed',
      startAt: null,
      endAt: '2026-12-24T12:00:00.000Z',
      clearStart: false,
      clearEnd: false,
    })
    expect(result.structuredContent).toMatchObject({
      variantId: 'v1',
      displayName: 'Renamed',
      startAt: '2026-12-01T12:00:00.000Z',
      endAt: '2026-12-24T12:00:00.000Z',
      status: 'draft',
    })
  })

  it('clears a bound when null is submitted', async () => {
    client.queue(
      DRAFT,
      answer(UpdateDocumentVariantSettingsMutation, {
        updateDocumentVariantSettings: {
          result: {
            rowId: 'v1',
            displayName: 'Campaign',
            orderIndex: 'a1',
            startAt: null,
            endAt: null,
            status: 'draft',
          },
        },
      }),
    )

    await updateVariant({ variantId: 'v1', startAt: null })

    expect(client.lastCall().variables).toMatchObject({
      startAt: null,
      clearStart: true,
      clearEnd: false,
    })
  })

  it('refuses a published variant without mutating', async () => {
    client.queue(
      answer(VariantSettingsQuery, {
        documentVariant: {
          rowId: 'v1',
          displayName: 'Live',
          orderIndex: 'a1',
          startAt: null,
          endAt: null,
          status: 'published',
        },
      }),
    )

    const result = await updateVariant({ variantId: 'v1', displayName: 'X' })

    expect(result.isError).toBe(true)
    expect(result.content[0]!.text).toContain('publish')
    expect(client.operationNames()).not.toContain(
      'McpUpdateDocumentVariantSettings',
    )
  })

  it('refuses an unknown variant', async () => {
    client.queue(answer(VariantSettingsQuery, { documentVariant: null }))

    const result = await updateVariant({ variantId: 'nope' })

    expect(result.isError).toBe(true)
  })

  it('refuses an effective window that would never serve', async () => {
    client.queue(DRAFT)

    const result = await updateVariant({
      variantId: 'v1',
      endAt: '2026-11-01T12:00:00.000Z',
    })

    expect(result.isError).toBe(true)
    expect(result.content[0]!.text).toContain('endAt')
    expect(client.operationNames()).not.toContain(
      'McpUpdateDocumentVariantSettings',
    )
  })

  it('rejects a non-ISO instant', async () => {
    await expect(
      updateVariant({ variantId: 'v1', startAt: 'tomorrow' as never }),
    ).rejects.toThrow(/invalid/iu)
    expect(client.sent).toHaveLength(0)
  })
})

import { beforeEach, describe, expect, it } from 'vitest'

import { callTool, recordingClient } from '../tool-harness.js'
import { registerCreateVariantTool } from './create-variant.js'

let client = recordingClient()

function createVariant(args: Record<string, unknown>) {
  return callTool(
    (server) => registerCreateVariantTool(server, client.gql),
    args,
  )
}

const PAGE = {
  documentTrees: { nodes: [{ rowId: 'r1', documentId: 'd1' }] },
}

beforeEach(() => {
  client = recordingClient()
})

describe('create_variant', () => {
  it('appends past the highest existing variant key', async () => {
    client.queue(
      PAGE,
      { documentVariants: { nodes: [{ orderIndex: 'a1' }] } },
      {
        createDocumentVariant: {
          result: { rowId: 'v2', displayName: 'Christmas', status: 'draft' },
        },
      },
    )

    const result = await createVariant({
      rowId: 'r1',
      displayName: 'Christmas',
    })

    expect(client.lastCall().variables['orderIndex']).toBe('a2')
    expect(result.structuredContent).toMatchObject({
      variantId: 'v2',
      displayName: 'Christmas',
      status: 'draft',
    })
  })

  it('starts the key sequence when the highest cannot be read', async () => {
    client.queue(
      PAGE,
      {},
      {
        createDocumentVariant: { result: { rowId: 'v2', status: 'draft' } },
      },
    )

    await createVariant({ rowId: 'r1', displayName: 'First' })

    expect(client.lastCall().variables['orderIndex']).toBe('a0')
  })

  it('refuses a row that carries no document', async () => {
    client.queue({ documentTrees: { nodes: [] } })

    const result = await createVariant({ rowId: 'nope', displayName: 'X' })

    expect(result.isError).toBe(true)
    expect(result.content[0]!.text).toContain('kind')
  })
})

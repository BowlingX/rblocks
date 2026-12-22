import { expect, it } from 'vitest'

import {
  callTool,
  failure,
  recordingClient,
} from '#tools/__fixtures__/tool-harness.js'

import { registerReadAssetsTool } from './read-assets.js'

const ID = '0199d0a0-0000-7000-8000-000000000001'

const readAssets = (
  client: ReturnType<typeof recordingClient>,
  args: Record<string, unknown>,
) =>
  callTool(
    (server) => registerReadAssetsTool(server, { gql: client.gql }),
    args,
  )

it('read_render_assets: delivers assets as the caller', async () => {
  const client = recordingClient()
  client.respondWith({
    data: {
      assetDelivery: [
        {
          id: ID,
          kind: 'image',
          src: 'signed/1',
          sources: [],
          transform: 'q:80',
        },
      ],
    },
  })

  const result = await readAssets(client, {
    requests: [{ id: ID, transform: 'q:80' }],
    image: { widths: [640] },
  })

  expect(client.lastCall().variables).toEqual({
    requests: [{ id: ID, transform: 'q:80' }],
    image: { widths: [640] },
  })
  expect(result.structuredContent).toEqual({
    assets: [
      expect.objectContaining({ id: ID, src: 'signed/1', transform: 'q:80' }),
    ],
  })
})

it('read_render_assets: answers a refused read as an error', async () => {
  const client = recordingClient()
  client.respondWith(failure(new Error('refused')))
  const result = await readAssets(client, { requests: [{ id: ID }] })
  expect(result.isError).toBe(true)
})

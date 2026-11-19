import { createPageDocument } from '@rblocks/core/cms'
import { beforeEach, expect, it } from 'vitest'
import * as Y from 'yjs'

import type { ContentReadDeps } from './content-read.js'

import { editContext } from './__fixtures__/edit-context.js'
import { aboutPageRow, noPageRow } from './__fixtures__/rows.js'
import {
  callTool,
  type RecordingClient,
  recordingClient,
} from './__fixtures__/tool-harness.js'
import { registerGetDocumentNodesTool } from './document-nodes.js'

let client: RecordingClient
let read: Parameters<ContentReadDeps['readLive']>[0] | undefined

function sliderDoc() {
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: editContext().ctx.schemaRegistry,
  })
  const slider = doc.addNode('root', 'slider', {})
  return { doc, slider, slides: `${slider}:slides` }
}

function getNodes(doc: ReturnType<typeof sliderDoc>['doc'], nodes: string[]) {
  return callTool(
    (server) =>
      registerGetDocumentNodesTool(server, {
        gql: client.gql,
        readLive: (target, reader) => {
          read = target
          return Promise.resolve(reader(doc))
        },
      }),
    { rowId: 'r1', nodes },
  )
}

beforeEach(() => {
  client = recordingClient()
  read = undefined
})

it('reads the asked nodes from the room of the row', async () => {
  const { doc, slider, slides } = sliderDoc()
  const [lead] = doc.getChildren(slides)
  client.respondWith(aboutPageRow())

  const result = await getNodes(doc, [lead!, slides, 'node-gone'])

  expect(read).toEqual({ variantId: 'v1', documentId: 'd1' })
  expect(result.structuredContent).toMatchObject({
    rowId: 'r1',
    variantId: 'v1',
    nodes: [
      { id: lead, type: 'hero', parent: slides, children: [] },
      { id: slides, type: '$slot', slotName: 'slides', parent: slider },
    ],
    missing: ['node-gone'],
  })
})

it('refuses a row the tree does not hold', async () => {
  client.respondWith(noPageRow())

  const result = await getNodes(sliderDoc().doc, ['node-1'])

  expect(result.isError).toBe(true)
  expect(read).toBeUndefined()
})

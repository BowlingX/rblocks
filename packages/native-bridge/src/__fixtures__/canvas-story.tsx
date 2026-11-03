import { expect, waitFor } from 'storybook/test'

import type { Configure, Point, Rect } from '#protocol'

import { BridgeSession } from '#bridge'
import { CanvasSurface } from '#surfaces'

import { createDemoDocument, demoRegistry } from './demo-document.js'
import { createNativePeer, type NativePeer } from './native-peer.js'

/** A native peer and the demo document a canvas surface story renders. */
export function createCanvasStory(configuration: Partial<Configure> = {}) {
  return { peer: createNativePeer(configuration), ...createDemoDocument() }
}

export type CanvasStoryState = ReturnType<typeof createCanvasStory>

/** The canvas surface over the demo document, in a session with the peer. */
export function CanvasStory({ story }: { story: CanvasStoryState }) {
  return (
    <BridgeSession transport={story.peer.transport} surface="canvas">
      <CanvasSurface doc={story.doc} registry={demoRegistry} />
    </BridgeSession>
  )
}

/** The story of each story in a file: fresh before each, rendered by `render`. */
export function canvasStories() {
  let story = createCanvasStory()
  return {
    current: () => story,
    fresh: (configuration?: Partial<Configure>) => () => {
      story = createCanvasStory(configuration)
    },
    render: () => <CanvasStory story={story} />,
  }
}

/** Shows the whole primary frame in a small web view. */
export async function zoomOut(peer: NativePeer, seq = 1) {
  await peer.client.emit('camera.set', {
    camera: { x: 0, y: 0, scale: 0.3 },
    seq,
  })
  await waitFor(() => expect(peer.last('overlay')?.cameraSeq).toBe(seq))
}

/** Selects `nodeId` and waits for its rect in the primary frame. */
export async function selectedRect(peer: NativePeer, nodeId: string) {
  await peer.client.emit('selection.set', { nodeIds: [nodeId] })
  let rect: Rect | undefined
  await waitFor(() => {
    const entry = peer
      .last('overlay')
      ?.selection.find((selected) => selected.nodeId === nodeId)
    rect = entry?.rects.find(({ frameId }) => frameId === 'page-1')?.rect
    expect(rect?.height).toBeGreaterThan(0)
  })
  return rect!
}

export function centerOf({ x, y, width, height }: Rect): Point {
  return { x: x + width / 2, y: y + height / 2 }
}

/** The labels of the last outline snapshot, in order. */
export function outlineLabels(peer: NativePeer) {
  return peer.last('outline.snapshot')?.rows.map((row) => row.label)
}

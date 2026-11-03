import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'

import type { CanvasValue } from '#canvas'
import type { Overlay, PresenceUser, RemoteUser } from '#protocol'

import { cameraOf, nodeFrameRects } from '#canvas'
import { hoveredNodeId, type SelectionState } from '#selection'

type MeasuredCanvas = Pick<CanvasValue, 'frames' | 'surface' | 'store'>

type NodeRects = Overlay['selection'][number]

type Claim = PresenceUser['editing'][number]

function rendered(node: NodeRects) {
  return node.rects.length > 0
}

function claimant(user: PresenceUser, { kind, via }: Claim): RemoteUser {
  return {
    clientId: user.clientId,
    name: user.name,
    color: user.color,
    avatarUrl: user.avatarUrl,
    ...(kind ? { kind } : {}),
    ...(via ? { via } : {}),
  }
}

function remoteNodes(
  users: readonly PresenceUser[],
  measure: (nodeId: string) => NodeRects,
) {
  const claimants = new Map<
    string,
    { user: RemoteUser; nodeIds: Set<string> }
  >()
  for (const user of users) {
    for (const claim of user.editing) {
      const key = [user.clientId, claim.kind, claim.via].join('\u0000')
      const entry = getOrCreate(claimants, key, () => ({
        user: claimant(user, claim),
        nodeIds: new Set<string>(),
      }))
      entry.nodeIds.add(claim.nodeId)
    }
  }
  return [...claimants.values()].flatMap(({ user, nodeIds }) => {
    const nodes = [...nodeIds]
      .map((nodeId) => measure(nodeId))
      .filter((node) => rendered(node))
    return nodes.length > 0 ? [{ user, nodes }] : []
  })
}

/** What native draws over the canvas, measured now in web view coordinates; hover and remote nodes only while a frame renders them, remote nodes per user and actor. */
export function measureOverlay(
  canvas: MeasuredCanvas,
  selection: SelectionState,
  users: readonly PresenceUser[],
  label: (nodeId: string) => string,
): Overlay {
  const { transform, cameraSeq } = canvas.store.getState()
  const measure = (nodeId: string) => ({
    nodeId,
    label: label(nodeId),
    rects: nodeFrameRects(canvas, nodeId),
  })
  const hovered = hoveredNodeId(selection)
  const hover = hovered === null ? null : measure(hovered)
  return {
    camera: cameraOf(transform),
    cameraSeq,
    hover: hover && rendered(hover) ? hover : null,
    selection: selection.nodeIds.map(measure),
    remote: remoteNodes(users, measure),
    textFields: [],
    richtext: null,
  }
}

import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'

import type { Overlay, PresenceUser, RemoteUser } from '#protocol'

import { cameraOf, type CanvasState } from '#canvas'
import { type RichtextOverlay } from '#richtext'
import { hoveredNodeId, type SelectionState } from '#selection'

type NodeRects = Overlay['selection'][number]

type Claim = PresenceUser['editing'][number]

/** Measures the targets the overlay shows, in web view coordinates. */
export interface OverlayTargets {
  node: (nodeId: string) => NodeRects
  /** A richtext field as presence names it; the node where it is not rendered. */
  field: (nodeId: string, fieldPath: string) => NodeRects
}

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

function measuredOnce(targets: OverlayTargets): OverlayTargets {
  const nodes = new Map<string, NodeRects>()
  const fields = new Map<string, NodeRects>()
  return {
    node: (nodeId) => getOrCreate(nodes, nodeId, () => targets.node(nodeId)),
    field: (nodeId, fieldPath) =>
      getOrCreate(fields, `${nodeId}\u0000${fieldPath}`, () =>
        targets.field(nodeId, fieldPath),
      ),
  }
}

function claimedTarget({ nodeId, fieldPath }: Claim, targets: OverlayTargets) {
  const rects =
    fieldPath === null ? targets.node(nodeId) : targets.field(nodeId, fieldPath)
  return { ...rects, fieldPath }
}

function claimsByActor(users: readonly PresenceUser[]) {
  const claimants = new Map<
    string,
    { user: RemoteUser; claims: Map<string, Claim> }
  >()
  for (const user of users) {
    for (const claim of user.editing) {
      const key = [user.clientId, claim.kind, claim.via].join('\u0000')
      const entry = getOrCreate(claimants, key, () => ({
        user: claimant(user, claim),
        claims: new Map<string, Claim>(),
      }))
      entry.claims.set(`${claim.nodeId}\u0000${claim.fieldPath ?? ''}`, claim)
    }
  }
  return claimants.values()
}

function remoteTargets(
  users: readonly PresenceUser[],
  targets: OverlayTargets,
) {
  return [...claimsByActor(users)].flatMap(({ user, claims }) => {
    const measured = [...claims.values()]
      .map((claim) => claimedTarget(claim, targets))
      .filter((target) => rendered(target))
    return measured.length > 0 ? [{ user, targets: measured }] : []
  })
}

/** What native draws over the canvas under the canvas camera, each target measured once; hover and remote targets only while a frame renders them, remote ones per user and actor, a claimed richtext field in place of its node. */
export function measureOverlay(
  { transform, cameraSeq }: Pick<CanvasState, 'transform' | 'cameraSeq'>,
  selection: SelectionState,
  users: readonly PresenceUser[],
  targets: OverlayTargets,
  richtext: RichtextOverlay,
): Overlay {
  const measure = measuredOnce(targets)
  const hovered = hoveredNodeId(selection)
  const hover = hovered === null ? null : measure.node(hovered)
  return {
    camera: cameraOf(transform),
    cameraSeq,
    hover: hover && rendered(hover) ? hover : null,
    selection: selection.nodeIds.map((nodeId) => measure.node(nodeId)),
    remote: remoteTargets(users, measure),
    ...richtext,
  }
}

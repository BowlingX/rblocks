import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { RemoteEditingTarget } from '@rblocks/core/internal/editor/presence/remote-editing/remote-editing.js'

import { readActorFields } from '@rblocks/core/internal/editor/presence/participants.js'
import { fieldDomPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'
import {
  editingFieldElement,
  editingTargetRect,
} from '@rblocks/core/internal/editor/presence/remote-editing/measure-editing-targets.js'
import { dropNestedTargets } from '@rblocks/core/internal/editor/presence/remote-editing/nested-editing-targets.js'

import type { Overlay, Rect } from '#protocol'

import {
  type FrameRead,
  type NodeRectCache,
  nodeElementIn,
  rectOf,
} from '#canvas/node-rects.js'

type Doc = PageDocument<SchemaRegistry>

type RemoteTarget = Overlay['remote'][number]

interface LocatedTarget {
  target: RemoteEditingTarget
  domPath: string | null
}

interface PlacedTarget {
  target: RemoteEditingTarget
  element: Element
  rect: Rect
}

function hasSize({ width, height }: Rect) {
  return width > 0 && height > 0
}

function placedIn(
  frameDocument: Document,
  { target, domPath }: LocatedTarget,
): PlacedTarget[] {
  const node = nodeElementIn(frameDocument, target.node)
  if (!node) return []
  const field = editingFieldElement(node, domPath)
  const rect = rectOf(editingTargetRect(field, node))
  return hasSize(rect) ? [{ target, element: field ?? node, rect }] : []
}

function markersIn(frameDocument: Document, located: LocatedTarget[]) {
  return dropNestedTargets(
    located.flatMap((target) => placedIn(frameDocument, target)),
  )
}

function locate(doc: Doc, target: RemoteEditingTarget): LocatedTarget {
  const { node, path } = target
  const domPath = path === undefined ? null : fieldDomPath(doc, node, path)
  return { target, domPath }
}

function sameTarget(a: RemoteEditingTarget, b: RemoteEditingTarget) {
  return a.node === b.node && a.path === b.path
}

function markerOf(
  target: RemoteEditingTarget,
  reads: FrameRead<PlacedTarget[]>[],
  label: (nodeId: string) => string,
): RemoteTarget[] {
  const rects = reads.flatMap(({ frameId, value, project }) =>
    value
      .filter((placed) => sameTarget(placed.target, target))
      .map(({ rect }) => ({ frameId, rect: project(rect) })),
  )
  if (rects.length === 0) return []
  const { node, path, name, color, parallel } = target
  return [
    {
      nodeId: node,
      label: label(node),
      rects,
      fieldPath: path ?? null,
      user: { name, color, ...readActorFields(target) },
      parallel,
    },
  ]
}

/** The markers of what others edit, measured in every frame like the web editor's: the claimed field's content or else the node, a claim inside a narrower one of the same actor dropped. */
export function measureRemoteTargets(
  doc: Doc,
  rects: NodeRectCache,
  label: (nodeId: string) => string,
  targets: readonly RemoteEditingTarget[],
): RemoteTarget[] {
  if (targets.length === 0) return []
  let located: LocatedTarget[] | undefined
  const reads = rects.inFrames(
    `remote\u0000${JSON.stringify(targets)}`,
    (frameDocument) =>
      markersIn(
        frameDocument,
        (located ??= targets.map((target) => locate(doc, target))),
      ),
  )
  return targets.flatMap((target) => markerOf(target, reads, label))
}

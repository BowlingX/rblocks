import * as z from 'zod'

import { defineMessages, request } from './catalog.js'
import { nodeRectsSchema } from './overlay.js'
import {
  emptySchema,
  graphicSchema,
  idSchema,
  nodeRefSchema,
  pointSchema,
  ranSchema,
  rectSchema,
  relativePositionSchema,
} from './primitives.js'
import { described, named } from './registry.js'

export const nodeTargetSchema = named(
  'NodeTarget',
  z.strictObject({ targetId: idSchema, position: relativePositionSchema }),
  'Where nodes go: before or after targetId, or inside it; inside a slot (nodeId:slotName) puts them in that slot, inside a component in its first slot.',
)

const nodeIdsSchema = described(
  z.array(idSchema).min(1),
  'Components in document order, none inside another.',
)

const nodeIdsShape = { nodeIds: nodeIdsSchema }

const nodeIdsPayloadSchema = named('NodeIds', z.strictObject(nodeIdsShape))

const componentTypeSchema = described(z.string().min(1), 'A component type.')

const snapshotSchema = described(
  z.string().min(1),
  'A copied node and its descendants, base64 encoded.',
)

const clipSchema = named(
  'NodeClip',
  z.strictObject({
    label: z.string(),
    count: described(
      z.number().int().positive(),
      'The components in the copy, the node included.',
    ),
    snapshot: snapshotSchema,
  }),
)

const dropSchema = named(
  'NodeDrop',
  z.strictObject({
    target: nodeTargetSchema,
    frameId: idSchema,
    rect: described(
      rectSchema,
      'The target in that frame in world coordinates: the node beside which the nodes land, or the node or slot they go into.',
    ),
    direction: described(
      z.enum(['vertical', 'horizontal']),
      'How the target and its siblings line up, which says where before and after are.',
    ),
  }),
)

const insertOptionSchema = named(
  'InsertOption',
  z.strictObject({
    type: componentTypeSchema,
    label: z.string(),
    category: z.string().nullable(),
    icon: graphicSchema.nullable(),
  }),
)

export const nodeNativeMessages = defineMessages({
  'node.at': request(
    'The component under a point in world coordinates, without selecting it; editsText is true where a long press edits a richtext field in place.',
    z.strictObject({ point: pointSchema }),
    z.strictObject({
      node: nodeRectsSchema.nullable(),
      editsText: z.boolean(),
    }),
  ),
  'node.remove': request(
    'Deletes the nodes as one undo step.',
    nodeIdsPayloadSchema,
    z.strictObject({
      nextNodeId: described(
        idSchema.nullable(),
        'The node to select next: the next sibling of the last node, else the previous one, else the parent.',
      ),
    }),
  ),
  'node.duplicate': request(
    'Places a copy right after each node as one undo step and selects the copies; answers with them.',
    nodeIdsPayloadSchema,
    nodeIdsPayloadSchema,
  ),
  'node.move': request(
    'Moves the nodes to a target, each after the one before, as one undo step.',
    z.strictObject({ ...nodeIdsShape, target: nodeTargetSchema }),
    emptySchema,
  ),
  'node.moveBy': request(
    'Moves the nodes before the sibling preceding the first (-1) or after the one following the last (1) as one undo step; ran is false when there is no such sibling.',
    z.strictObject({ ...nodeIdsShape, offset: z.literal([-1, 1]) }),
    ranSchema,
  ),
  'node.dropTargets': request(
    'Every target that takes all the nodes at once, outside their own subtrees; empty when one of them cannot move.',
    nodeIdsPayloadSchema,
    z.strictObject({ targets: z.array(nodeTargetSchema) }),
  ),
  'node.dropTarget': request(
    'Where the nodes land when dropped at a point in world coordinates, outside their own subtrees; null where nothing takes them.',
    z.strictObject({ ...nodeIdsShape, point: pointSchema }),
    z.strictObject({ drop: dropSchema.nullable() }),
  ),
  'node.insert': request(
    'Adds a component at a target as one undo step; answers with the new node.',
    z.strictObject({ type: componentTypeSchema, target: nodeTargetSchema }),
    nodeRefSchema,
  ),
  'node.insertOptions': request(
    'The components that can be added at a target.',
    z.strictObject({ target: nodeTargetSchema }),
    z.strictObject({ options: z.array(insertOptionSchema) }),
  ),
  'node.copy': request(
    'Copies a node for node.paste.',
    nodeRefSchema,
    z.strictObject({ clip: clipSchema }),
  ),
  'node.paste': request(
    'Inserts a copied node at a target as one undo step; answers with the new node.',
    z.strictObject({ snapshot: snapshotSchema, target: nodeTargetSchema }),
    nodeRefSchema,
  ),
})

export type NodeTarget = z.infer<typeof nodeTargetSchema>
export type NodeClip = z.infer<typeof clipSchema>
export type InsertOption = z.infer<typeof insertOptionSchema>
export type NodeDrop = z.infer<typeof dropSchema>

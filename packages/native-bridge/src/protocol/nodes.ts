import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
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

const nodeIdsSchema = named(
  'NodeIds',
  z.strictObject({
    nodeIds: described(
      z.array(idSchema).min(1),
      'Components in document order, none inside another.',
    ),
  }),
)

const knobRefSchema = named(
  'KnobRef',
  z.strictObject({
    nodeId: idSchema,
    key: described(idSchema, "The knob's key in selection.node."),
  }),
)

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

const commandStateSchema = named(
  'NodeCommandState',
  z.strictObject({
    moveUp: described(
      z.boolean(),
      'The nodes share a slot and the sibling before the first takes them before it.',
    ),
    moveDown: described(
      z.boolean(),
      'The nodes share a slot and the sibling after the last takes them after it.',
    ),
    paste: described(z.boolean(), 'node.paste takes the snapshot.'),
    parentId: described(
      idSchema.nullable(),
      'The component whose slot holds the first node; null at the document root.',
    ),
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
    nodeIdsSchema,
    z.strictObject({
      nextNodeId: described(
        idSchema.nullable(),
        'The node to select next: the next sibling of the last node, else the previous one, else the parent.',
      ),
    }),
  ),
  'node.duplicate': request(
    'Places a copy right after each node as one undo step and selects the copies; answers with them.',
    nodeIdsSchema,
    nodeIdsSchema,
  ),
  'node.move': request(
    'Moves the nodes to a target, each after the one before, as one undo step.',
    nodeIdsSchema.extend({ target: nodeTargetSchema }),
    emptySchema,
  ),
  'node.moveBy': request(
    'Moves the nodes, which share a slot, before the sibling preceding the first (-1) or after the one following the last (1) as one undo step; ran is false when they span slots or there is no such sibling to pass.',
    nodeIdsSchema.extend({ offset: z.literal([-1, 1]) }),
    ranSchema,
  ),
  'node.dropTargets': request(
    'Every target that takes all the nodes at once, outside their own subtrees; empty when one of them cannot move.',
    nodeIdsSchema,
    z.strictObject({ targets: z.array(nodeTargetSchema) }),
  ),
  'node.dropTarget': request(
    'Where the nodes land when dropped at a point in world coordinates, outside their own subtrees; null where nothing takes them.',
    nodeIdsSchema.extend({ point: pointSchema }),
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
    'Copies a component and its descendants for node.paste.',
    nodeRefSchema,
    z.strictObject({ clip: clipSchema }),
  ),
  'node.paste': request(
    'Inserts a copy as one undo step after nodeId, else into the first slot of nodeId that takes it, or at the document root without nodeId; selects the new node and answers with it.',
    z.strictObject({
      snapshot: snapshotSchema,
      nodeId: idSchema.nullable(),
    }),
    nodeRefSchema,
  ),
  'node.commands': request(
    'Which node commands run for the nodes, none of them inside another; paste goes to the last node, or the document root without nodes.',
    z.strictObject({
      nodeIds: described(z.array(idSchema), 'Components in document order.'),
      snapshot: described(
        snapshotSchema.nullable(),
        'The copy that paste would insert.',
      ),
    }),
    commandStateSchema,
  ),
  'node.runAction': request(
    "Runs one of the component's editor actions, its prop edits as one undo step; ran is false when the node no longer has the action or the action is disabled.",
    z.strictObject({ nodeId: idSchema, actionId: idSchema }),
    ranSchema,
  ),
  'knob.begin': event(
    "Starts a drag of the component's spacing knob: knob.set writes for that knob are one undo step until knob.end, or until the selection leaves its node; a node without the knob starts none.",
    knobRefSchema,
  ),
  'knob.set': event(
    "Sets the dragged spacing knob's prop to value, rounded to the knob's step and kept within its range; it writes only for the knob knob.begin started, until its drag ends.",
    named(
      'KnobSet',
      z.strictObject({ ...knobRefSchema.shape, value: z.number() }),
    ),
  ),
  'knob.step': event(
    "Moves the spacing knob's prop from its current value by steps times the knob's step, kept within its range, as one undo step; ignored while a knob drags.",
    named(
      'KnobStep',
      z.strictObject({ ...knobRefSchema.shape, steps: z.number().int() }),
    ),
  ),
  'knob.end': event(
    "Ends knob.begin's drag; cancel undoes its writes.",
    z.strictObject({ cancel: z.boolean() }),
  ),
})

export type NodeTarget = z.infer<typeof nodeTargetSchema>
export type NodeClip = z.infer<typeof clipSchema>
export type InsertOption = z.infer<typeof insertOptionSchema>
export type NodeDrop = z.infer<typeof dropSchema>

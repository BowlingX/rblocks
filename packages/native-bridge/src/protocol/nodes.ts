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

export const nodeIdsSchema = named(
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

const insertContentSchema = named(
  'InsertContent',
  z.discriminatedUnion('kind', [
    z.strictObject({
      kind: z.literal('component'),
      type: componentTypeSchema,
    }),
    z.strictObject({
      kind: z.literal('symbol'),
      symbolId: described(idSchema, "The symbol's document."),
      name: described(z.string(), "The new node's name."),
    }),
  ]),
  'What an insert adds: a new component of a type, or a node that shows a symbol.',
)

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

const insertPlaceSchema = named(
  'InsertPlace',
  z.strictObject({
    target: nodeTargetSchema,
    slot: described(
      z.string().nullable(),
      "The slot's label for a target inside one; null beside the node.",
    ),
    disabled: described(z.boolean(), 'No component fits there.'),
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
    insert: described(
      z.array(insertPlaceSchema),
      'Where a component can be added for one node: before it, after it and inside each of its slots; empty for none or several nodes.',
    ),
    symbolId: described(
      idSchema.nullable(),
      'The document of the symbol the one node shows; null for a component, and for none or several nodes.',
    ),
    createsSymbol: described(
      z.boolean(),
      'symbol.extract takes the one node, and its place takes a symbol.',
    ),
    unlinksSymbol: described(
      z.boolean(),
      'symbol.unlink takes the one node: its symbol has loaded, and its place takes what that holds.',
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
      'The target in that frame in world coordinates: the node beside which the nodes land, or the node or slot they go into; the frame for the empty document root.',
    ),
    direction: described(
      z.enum(['vertical', 'horizontal', 'horizontalReverse']),
      'How the target and its siblings line up, which says where before and after are; horizontalReverse runs from right to left.',
    ),
  }),
)

const insertOptionSchema = named(
  'InsertOption',
  z.strictObject({
    type: componentTypeSchema,
    label: z.string(),
    category: z.string().nullable(),
    icon: described(
      graphicSchema.nullable(),
      "The component's own icon; null where its schema names none.",
    ),
    disabled: described(
      z.boolean(),
      'node.insert without a target places none: neither the selection nor the document root takes the component.',
    ),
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
    'Adds the content as one undo step at a target; without one into the first slot of the last selected component that takes it, else after that component, or at the end of the document root without a selection. Selects the new node and answers with it.',
    z.strictObject({
      content: insertContentSchema,
      target: nodeTargetSchema.nullable(),
    }),
    nodeRefSchema,
  ),
  'node.insertOptions': request(
    'The components that can be added, in the order the site lists them: at a target those that fit it; without one every component the document can hold.',
    z.strictObject({ target: nodeTargetSchema.nullable() }),
    z.strictObject({ options: z.array(insertOptionSchema) }),
  ),
  'node.insertTargets': request(
    'Every target that takes the content: the document root first, where it takes it, then the nodes and slots in document order; empty for a component the document cannot hold and for the symbol it is itself.',
    z.strictObject({ content: insertContentSchema }),
    z.strictObject({ targets: z.array(nodeTargetSchema) }),
  ),
  'node.insertTarget': request(
    'Where the content lands when dropped at a point in world coordinates: at the innermost node under it that takes it, as node.dropTarget finds it; off every such node after the last component of the document root, or inside the empty root, in the frame nearest to the point; null where nothing takes it.',
    z.strictObject({ content: insertContentSchema, point: pointSchema }),
    z.strictObject({ drop: dropSchema.nullable() }),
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
export type InsertContent = z.infer<typeof insertContentSchema>
export type InsertOption = z.infer<typeof insertOptionSchema>
export type InsertPlace = z.infer<typeof insertPlaceSchema>
export type NodeDrop = z.infer<typeof dropSchema>

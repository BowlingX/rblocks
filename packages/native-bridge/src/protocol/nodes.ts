import * as z from 'zod'

import { defineMessages, request } from './catalog.js'
import {
  emptySchema,
  graphicSchema,
  idSchema,
  nodeRefSchema,
  ranSchema,
  relativePositionSchema,
} from './primitives.js'
import { described, named } from './registry.js'

export const nodeTargetSchema = named(
  'NodeTarget',
  z.strictObject({
    nodeId: idSchema,
    position: relativePositionSchema,
    slotName: z.string().nullish(),
  }),
  'Where a node goes: beside nodeId, or inside it, into slotName or else its first slot.',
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
  'node.remove': request(
    'Deletes a node as one undo step.',
    nodeRefSchema,
    z.strictObject({
      nextNodeId: described(
        idSchema.nullable(),
        'The node to select next: the next sibling, else the previous one, else the parent.',
      ),
    }),
  ),
  'node.duplicate': request(
    'Places a copy right after the node as one undo step; answers with the copy.',
    nodeRefSchema,
    nodeRefSchema,
  ),
  'node.move': request(
    'Moves a node to a target as one undo step.',
    z.strictObject({ nodeId: idSchema, target: nodeTargetSchema }),
    emptySchema,
  ),
  'node.moveBy': request(
    'Swaps a node with its previous (-1) or next (1) sibling as one undo step; ran is false when there is no such sibling.',
    z.strictObject({ nodeId: idSchema, offset: z.literal([-1, 1]) }),
    ranSchema,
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

import * as z from 'zod'

import type { CollectionDescriptor } from '#registry/collections.js'

import type { CollectionToolsContext } from './context.js'

export function targetOf(ctx: CollectionToolsContext, name: string) {
  return {
    descriptor: ctx.collections.find((entry) => entry.name === name)!,
    schema: ctx.registry[name]!,
  }
}

export const notATree = ({ name }: CollectionDescriptor) =>
  `Collection "${name}" is not a tree; leave out \`parent\`.`

/** Where a write lands: the draft publish of a publishable collection, else the live site. */
export const writeNote = (descriptor: CollectionDescriptor) =>
  descriptor.publishable
    ? 'Saved to the draft and queued in the draft publish; it goes live only when someone submits that publish.'
    : 'Live now: this collection has no publish flow.'

export const ID_INPUT = z
  .string()
  .describe('An item id from find_collection_items.')

export const REVISION_INPUT = z
  .number()
  .int()
  .optional()
  .describe(
    'The `revision` you read; the write is refused when the item changed since. Leave out to write over any change.',
  )

export const CONFIRM_INPUT = z
  .boolean()
  .optional()
  .describe('Required to actually delete.')

export const USED_BY_OUTPUT = z
  .number()
  .describe(
    'References from documents and other items to the items that would go.',
  )

export const DATA_INPUT = z.record(z.string(), z.unknown())

import type {
  StandardSchemaWithJSON,
  ToolAnnotations,
} from '@modelcontextprotocol/server'
import type * as z from 'zod'

import type { CollectionDescriptor } from '#registry/collections.js'
import type { ToolHandler, ToolServer } from '#tools/guard.js'

import type { CollectionToolsContext } from './context.js'

import { collectionNameInput } from './schemas.js'

/** A tool on the items of one collection; `input` builds its schema around the `collection` name input. */
export interface ItemTool<
  Input extends StandardSchemaWithJSON,
  Output extends StandardSchemaWithJSON,
> {
  name: string
  title: string
  description: string
  annotations: ToolAnnotations
  input: (collection: z.ZodType<string>) => Input
  output: Output
  /** Leaves out the collections the tool does not apply to; absent takes every collection. */
  applies?: (descriptor: CollectionDescriptor) => boolean
  handle: (ctx: CollectionToolsContext) => ToolHandler<Input, Output>
}

/** Pins the schema types of `tool`, so its handler is checked against its own input and output. */
export function itemTool<
  Input extends StandardSchemaWithJSON,
  Output extends StandardSchemaWithJSON,
>(tool: ItemTool<Input, Output>) {
  return tool
}

/** Registers `tool`; not without a collection it applies to. */
export function registerItemTool<
  Input extends StandardSchemaWithJSON,
  Output extends StandardSchemaWithJSON,
>(
  server: ToolServer,
  ctx: CollectionToolsContext,
  { name, input, output, applies, handle, ...config }: ItemTool<Input, Output>,
) {
  const collection = collectionNameInput(
    applies ? ctx.collections.filter(applies) : ctx.collections,
  )
  if (!collection) return
  server.registerTool(
    name,
    { ...config, inputSchema: input(collection), outputSchema: output },
    handle(ctx),
  )
}

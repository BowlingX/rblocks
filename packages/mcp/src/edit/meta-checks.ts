import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { serializeMetaFields } from '@rblocks/core/cms/static'
import { storedMeta } from '@rblocks/core/content'
import * as z from 'zod'

import type { RuntimeCheckContext } from './check-context.js'
import type { EditOp, OpProblem } from './ops.js'

import { resolvedBagProblems } from './bag-checks.js'
import { problems } from './check-context.js'
import { carryItemIds } from './item-ids.js'
import { newIssueProblems } from './new-issues.js'
import { patchProblems } from './undeclared-keys.js'

export function metaProblems(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'set_document_meta' }>,
  index: number,
  ctx: RuntimeCheckContext,
): OpProblem[] {
  const docType = doc.getDocType()
  if (!docType) {
    return problems(
      index,
      op.op,
      'This document has no type, so it has no metadata schema. Symbols carry no document type.',
    )
  }
  const schema = ctx.documentTypeRegistry[docType]
  if (!schema) {
    const known = Object.keys(ctx.documentTypeRegistry).join(', ')
    return problems(
      index,
      op.op,
      `Document type "${docType}" is not in the registry. Known types: ${known || '(none configured)'}`,
    )
  }
  const descriptor = ctx.documentTypes.find((entry) => entry.type === docType)
  const bag = resolvedBagProblems(op.patch, descriptor, ctx)

  const shape = (schema.meta as unknown as z.ZodObject<z.ZodRawShape>)
    .shape as Record<string, z.ZodType>
  const patch = patchProblems(
    op.patch,
    (key) => shape[key],
    (path) =>
      `"${path}" is not a metadata field of document type "${docType}". Call list_document_types for the schema.`,
    bag.refused,
    carryItemIds,
  )
  Object.assign(op.patch, patch.parsed)
  const messages = [...bag.messages, ...patch.messages]
  if (messages.length === 0) {
    const read = () => storedMeta(schema, serializeMetaFields(doc))
    messages.push(
      ...newIssueProblems(schema.meta, read, op.patch, 'The metadata'),
    )
  }
  return problems(index, op.op, ...messages)
}

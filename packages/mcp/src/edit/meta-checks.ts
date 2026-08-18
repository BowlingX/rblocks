import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { z } from 'zod'

import type { RuntimeCheckContext } from './check-context.js'
import type { EditOp } from './ops.js'
import type { OpProblem } from './static-checks.js'

import { resolvedBagProblems } from './bag-checks.js'
import { problems } from './check-context.js'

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
  if (bag.unresolved) return problems(index, op.op, ...bag.messages)

  const shape = (schema.meta as unknown as z.ZodObject<z.ZodRawShape>)
    .shape as Record<string, z.ZodType>
  const messages = [...bag.messages]
  for (const [key, value] of Object.entries(op.patch)) {
    const field = shape[key]
    if (!field) {
      messages.push(
        `"${key}" is not a metadata field of document type "${docType}". Call list_document_types for the schema.`,
      )
      continue
    }
    const result = field.safeParse(value)
    if (!result.success) {
      messages.push(`"${key}": ${z.prettifyError(result.error)}`)
    }
  }
  return problems(index, op.op, ...messages)
}

import type { SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import type { DocumentTypeDescriptor } from '#registry/document-types.js'
import type { ComponentDescriptor } from '#registry/project-schema.js'

import type { FieldResolutions } from './field-resolutions.js'
import type { OpProblem } from './ops.js'
import type { SymbolResolutions } from './resolve-symbols.js'

export interface RuntimeCheckContext extends FieldResolutions {
  components: ComponentDescriptor[]
  /** Live zod schemas: what actually validates props. */
  schemaRegistry: SchemaRegistry
  documentTypes: DocumentTypeDescriptor[]
  /** Live zod schemas: what actually validates metadata. */
  documentTypeRegistry: DocumentTypeRegistry
  symbols: SymbolResolutions
}

export function problems(
  index: number,
  op: string,
  ...messages: string[]
): OpProblem[] {
  return messages.map((message) => ({ index, op, message }))
}

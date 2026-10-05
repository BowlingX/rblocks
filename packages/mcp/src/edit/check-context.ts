import type { SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import type { DocumentTypeDescriptor } from '#registry/document-types.js'
import type { ComponentDescriptor } from '#registry/project-schema.js'

import type { LookupResolutions } from './lookup-values.js'
import type { OpProblem } from './ops.js'
import type { ResolvedAsset } from './resolve-assets.js'
import type { ResolvedLink } from './resolve-links.js'
import type { SymbolResolutions } from './resolve-symbols.js'

export interface RuntimeCheckContext {
  components: ComponentDescriptor[]
  /** Live zod schemas: what actually validates props. */
  schemaRegistry: SchemaRegistry
  documentTypes: DocumentTypeDescriptor[]
  /** Live zod schemas: what actually validates metadata. */
  documentTypeRegistry: DocumentTypeRegistry
  symbols: SymbolResolutions
  assets: Map<string, ResolvedAsset>
  links: Map<string, ResolvedLink>
  lookups: LookupResolutions
}

export function problems(
  index: number,
  op: string,
  ...messages: string[]
): OpProblem[] {
  return messages.map((message) => ({ index, op, message }))
}

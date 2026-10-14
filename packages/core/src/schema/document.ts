import type { ReactNode } from 'react'

import * as z from 'zod'

import {
  type AllowedChildType,
  type ExternalFieldDescriptor,
  collectExternalFields,
} from './component.js'

/** Resolver name of `documentQuery` fields. */
export const DOCUMENTS_RESOLVER_NAME = 'blocks:documents'

export interface DocumentSchemaInput<
  TType extends string = string,
  TMeta extends z.ZodObject<z.ZodRawShape> = z.ZodObject<z.ZodRawShape>,
> {
  /** The unique identifier of the document type, e.g. `page`, `blog-post`. */
  type: TType
  /** Zod schema describing the document-level metadata fields. */
  meta: TMeta
  /** Optional partial defaults for the meta fields when a document is created. */
  defaultMeta?: () => Partial<z.input<TMeta>>
  /** Optional descriptive label shown in the type picker. */
  displayLabel?: string
  /** Icon shown in the type picker and elsewhere. */
  treeIcon?: ReactNode
  /** Component schemas (and optionally `symbolRef`) allowed as direct children of the document root. Absent or empty: unrestricted. */
  allowedTypes?: AllowedChildType[]
}

export type DocumentSchema<
  TType extends string = string,
  TMeta extends z.ZodObject<z.ZodRawShape> = z.ZodObject<z.ZodRawShape>,
> = DocumentSchemaInput<TType, TMeta> & {
  externalFields: ExternalFieldDescriptor[]
}

export type DocumentTypeRegistry<
  TTypes extends Record<string, DocumentSchemaInput> = Record<
    string,
    DocumentSchemaInput
  >,
> = {
  [K in keyof TTypes]: TTypes[K] & {
    externalFields: ExternalFieldDescriptor[]
  }
}

export function defineDocument<
  TType extends string,
  TMeta extends z.ZodObject<z.ZodRawShape>,
>(input: DocumentSchemaInput<TType, TMeta>) {
  const externalFields = collectExternalFields(input.meta)
  if (
    externalFields.some(({ resolver }) => resolver === DOCUMENTS_RESOLVER_NAME)
  ) {
    throw new Error(
      `Document type "${input.type}": meta fields cannot list documents; list them in components.`,
    )
  }
  return { ...input, externalFields }
}

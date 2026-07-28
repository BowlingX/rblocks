import type { z } from 'zod'

// `SchemaRegistry` from `@rblocks/core/cms` is structurally assignable to this.
export interface McpSlotDef {
  label?: string | undefined
  allowedTypes?: readonly { readonly type: string }[] | undefined
}

export interface McpDefaultSlotChild {
  readonly type: string
  readonly defaultSlots?:
    | Readonly<Record<string, readonly McpDefaultSlotChild[] | undefined>>
    | undefined
}

export interface McpComponentSchema {
  readonly type: string
  readonly displayLabel?: string | undefined
  readonly props: z.ZodType
  readonly slots?: Readonly<Record<string, McpSlotDef>> | undefined
  readonly externalFields: readonly { readonly path: readonly string[] }[]
  /** Returns `unknown` so any `z.input<TProps>` stays structurally assignable. */
  readonly defaultValues?: (() => unknown) | undefined
  readonly defaultSlots?:
    | Readonly<Record<string, readonly McpDefaultSlotChild[] | undefined>>
    | undefined
}

export type McpSchemaRegistry = Readonly<Record<string, McpComponentSchema>>

// `DocumentTypeRegistry` from `@rblocks/core/schema` is structurally assignable
// to this.
export interface McpDocumentSchema {
  readonly type: string
  readonly displayLabel?: string | undefined
  readonly meta: z.ZodType
  readonly externalFields: readonly { readonly path: readonly string[] }[]
}

export type McpDocumentTypeRegistry = Readonly<
  Record<string, McpDocumentSchema>
>

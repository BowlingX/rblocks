import type * as z from 'zod'

import type { YMapProxy } from '#yjs'

import {
  type ComponentSchemaInput,
  type ExternalFieldDescriptor,
  SYMBOL_REF_TYPE,
} from '#schema'

/** A registry mapping component type names to their schemas */
export type SchemaRegistry = Record<
  string,
  ComponentSchemaInput & {
    externalFields: ExternalFieldDescriptor[]
  }
>

/** Extract output props type from a schema */
type SchemaProps<T extends ComponentSchemaInput> = z.infer<T['props']>

/** Extract input props type from a schema */
type SchemaInputProps<T extends ComponentSchemaInput> = z.input<T['props']>

export type AnyPropsOf<TRegistry extends SchemaRegistry> = {
  [K in keyof TRegistry]: SchemaProps<TRegistry[K]>
}[keyof TRegistry]

/** Extract input props type for a component type from the registry */
export type InputPropsForType<
  TRegistry extends SchemaRegistry,
  TType extends keyof TRegistry,
> = SchemaInputProps<TRegistry[TType]>

/** Extract output props type for a component type from the registry */
export type PropsForType<
  TRegistry extends SchemaRegistry,
  TType extends keyof TRegistry,
> = SchemaProps<TRegistry[TType]>

/** Extract slot names for a component type from the registry */
export type SlotNamesOf<
  TRegistry extends SchemaRegistry,
  TType extends keyof TRegistry,
> = TRegistry[TType] extends { slots?: infer S }
  ? S extends Record<string, unknown>
    ? keyof S & string
    : never
  : never

export interface ComponentNodeData<TType extends string = string> {
  type: TType
  props: YMapProxy<Record<string, unknown>> | null
  slotName?: undefined
  symbolId?: undefined
}

export interface SlotNodeData {
  type: typeof NODE_TYPE_SLOT
  props: YMapProxy<Record<string, unknown>> | null
  slotName: string
  symbolId?: undefined
}

export interface SymbolRefNodeData {
  type: typeof NODE_TYPE_SYMBOL_REF
  props: YMapProxy<Record<string, unknown>> | null
  slotName?: undefined
  symbolId: string
}

export type NodeData<TType extends string = string> =
  | ComponentNodeData<TType>
  | SlotNodeData
  | SymbolRefNodeData

export const NODE_TYPE_SLOT = '$slot' as const
export const NODE_TYPE_SYMBOL_REF = SYMBOL_REF_TYPE

export type InternalNodeType =
  | typeof NODE_TYPE_SLOT
  | typeof NODE_TYPE_SYMBOL_REF
export type NodeType = InternalNodeType | (string & {})

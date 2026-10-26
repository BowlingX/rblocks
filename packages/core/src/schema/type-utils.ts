import type { ReactNode, Ref } from 'react'

import type * as z from 'zod'

import type { InferSlots, SlotDef } from './component.js'
import type { ComponentEditorConfig, EditorApiMethods } from './editor/index.js'
import type { ProseMirrorNode } from './prosemirror.js'
import type { ResolverInput } from './resolvers.js'
import type { ExternalField, externalFieldBrand } from './types.js'

declare const externalDataPhantom: unique symbol
declare const externalRefetchPhantom: unique symbol

export type StringKeyOf<T> = Extract<
  { [K in keyof T]-?: NonNullable<T[K]> extends string ? K : never }[keyof T],
  string
>

export type ResolverType<T> =
  T extends ResolverInput<z.ZodType, infer TData> ? TData : never

/** Type-level marker of an external field's resolved data and `refetch` input. */
export interface ZodExternalField<TData = unknown, TRefetch = never> {
  readonly [externalDataPhantom]: TData
  readonly [externalRefetchPhantom]: TRefetch
}

type TransformRichTextField<T> = T extends (infer U)[]
  ? TransformRichText<U>[]
  : T extends object
    ? { [K in keyof T]: TransformRichText<T[K]> }
    : T

// The reverse `ProseMirrorNode extends T` check matches richtext exactly: a bare
// `T extends ProseMirrorNode` also captures any object with a `type` field.
type TransformRichText<T> = T extends unknown
  ? typeof externalFieldBrand extends keyof T
    ? T
    : T extends ProseMirrorNode
      ? ProseMirrorNode extends T
        ? ReactNode
        : TransformRichTextField<T>
      : TransformRichTextField<T>
  : never

type UnwrapZodModifiers<T> =
  T extends z.ZodOptional<infer U>
    ? UnwrapZodModifiers<U>
    : T extends z.ZodNullable<infer U>
      ? UnwrapZodModifiers<U>
      : T extends z.ZodDefault<infer U>
        ? UnwrapZodModifiers<U>
        : T

export interface StableItemId {
  /**
   * Stable per-item id; use as the React key for array items.
   *
   *     items.map((item) => <Row key={item.__id} item={item} />)
   */
  readonly __id?: string
}

type AllZodObjects<T extends readonly unknown[]> = T extends readonly []
  ? true
  : T extends readonly [infer Head, ...infer Tail]
    ? UnwrapZodModifiers<Head> extends z.ZodObject<z.ZodRawShape>
      ? AllZodObjects<Tail>
      : false
    : false

type AddStableIdToArrayItem<TItem, TInferred> =
  UnwrapZodModifiers<TItem> extends z.ZodObject<z.ZodRawShape>
    ? StableItemId & TInferred
    : UnwrapZodModifiers<TItem> extends z.ZodDiscriminatedUnion<infer Opts>
      ? AllZodObjects<Opts> extends true
        ? StableItemId & TInferred
        : TInferred
      : UnwrapZodModifiers<TItem> extends z.ZodUnion<infer Opts>
        ? AllZodObjects<Opts> extends true
          ? StableItemId & TInferred
          : TInferred
        : TInferred

type UnionWithStableItemIds<TOptions extends readonly unknown[]> =
  TOptions extends readonly [infer Head, ...infer Tail]
    ?
        | WithStableItemIds<Head, z.output<Head & z.ZodType>>
        | UnionWithStableItemIds<Tail>
    : never

/** `TOut`, the output of `TSchema`, with the optional {@link StableItemId} on the items of its object arrays at every depth. */
export type WithStableItemIds<TSchema, TOut> =
  UnwrapZodModifiers<TSchema> extends z.ZodArray<infer TItem>
    ? TOut extends readonly (infer TElement)[]
      ? AddStableIdToArrayItem<TItem, WithStableItemIds<TItem, TElement>>[]
      : TOut
    : UnwrapZodModifiers<TSchema> extends z.ZodObject<
          infer TShape extends z.ZodRawShape
        >
      ? TOut extends object
        ? {
            [K in keyof TOut]: K extends keyof TShape
              ? WithStableItemIds<TShape[K], TOut[K]>
              : TOut[K]
          }
        : TOut
      : UnwrapZodModifiers<TSchema> extends z.ZodUnion<infer TOptions>
        ? UnionWithStableItemIds<TOptions> | Exclude<TOut, object>
        : TOut

type InferDiscriminatedUnionOptions<T extends readonly unknown[]> =
  T extends readonly [infer Head, ...infer Tail]
    ? InferFieldWithExternals<Head> | InferDiscriminatedUnionOptions<Tail>
    : never

type InferUnionOptions<T extends readonly unknown[]> = T extends readonly [
  infer Head,
  ...infer Tail,
]
  ? InferFieldWithExternals<Head> | InferUnionOptions<Tail>
  : never

type InferFieldWithExternals<T> =
  T extends ZodExternalField<infer TData, unknown>
    ? T extends z.ZodType
      ? ExternalField<TData, z.infer<T>>
      : ExternalField<TData>
    : T extends z.ZodOptional<infer U>
      ? InferFieldWithExternals<U> | undefined
      : T extends z.ZodNullable<infer U>
        ? InferFieldWithExternals<U> | null
        : T extends z.ZodDefault<infer U>
          ? Exclude<InferFieldWithExternals<U>, undefined>
          : T extends z.ZodArray<infer TItem>
            ? AddStableIdToArrayItem<TItem, InferFieldWithExternals<TItem>>[]
            : T extends z.ZodDiscriminatedUnion<infer Options>
              ? InferDiscriminatedUnionOptions<Options>
              : T extends z.ZodUnion<infer Options>
                ? InferUnionOptions<Options>
                : T extends z.ZodObject<infer S extends z.ZodRawShape>
                  ? { [K in keyof S]: InferFieldWithExternals<S[K]> }
                  : T extends z.ZodType
                    ? z.infer<T>
                    : unknown

type UnionToIntersection<U> = (
  U extends unknown ? (x: U) => void : never
) extends (x: infer I) => void
  ? I
  : never

type CollectDiscriminatedUnionOverloads<
  T extends readonly unknown[],
  Prefix extends string,
> = T extends readonly [infer Head, ...infer Tail]
  ?
      | CollectExternalOverloads<Head, Prefix>
      | CollectDiscriminatedUnionOverloads<Tail, Prefix>
  : never

type CollectUnionOverloads<
  T extends readonly unknown[],
  Prefix extends string,
> = T extends readonly [infer Head, ...infer Tail]
  ? CollectExternalOverloads<Head, Prefix> | CollectUnionOverloads<Tail, Prefix>
  : never

type CollectExternalOverloads<T, Prefix extends string> =
  T extends ZodExternalField<infer TData, infer TRefetch>
    ? (
        fieldPath: Prefix,
        input: [TRefetch] extends [never] ? z.infer<T & z.ZodType> : TRefetch,
      ) => Promise<TData>
    : T extends z.ZodArray<infer TItem>
      ? CollectExternalOverloads<TItem, `${Prefix}.${number}`>
      : T extends z.ZodDiscriminatedUnion<infer Options>
        ? CollectDiscriminatedUnionOverloads<Options, Prefix>
        : T extends z.ZodUnion<infer Options>
          ? CollectUnionOverloads<Options, Prefix>
          : T extends z.ZodObject<infer S extends z.ZodRawShape>
            ? {
                [K in keyof S & string]: CollectExternalOverloads<
                  S[K],
                  `${Prefix}.${K}`
                >
              }[keyof S & string]
            : never

type ShapeExternalOverloads<TShape extends z.ZodRawShape> = {
  [K in keyof TShape & string]: CollectExternalOverloads<TShape[K], K>
}[keyof TShape & string]

type RefetchFn<TShape extends z.ZodRawShape> = UnionToIntersection<
  ShapeExternalOverloads<TShape>
>

// The bottom guard (`Record<string, never>`) matches schemas without a declared
// api; the top guard (`EditorApiMethods extends TApi`) matches the type-erased
// registry instantiation. Only concrete declarations inject the ref prop.
type EditorApiRefProp<T> = T extends {
  editor?: ComponentEditorConfig<infer _P, infer TApi> | undefined
}
  ? TApi extends Record<string, never>
    ? object
    : EditorApiMethods extends TApi
      ? object
      : { editorApiRef?: Ref<TApi> }
  : object

export type PropsOf<T> = T extends {
  props: z.ZodObject<infer TShape extends z.ZodRawShape>
  slots?: infer S extends Record<string, SlotDef>
}
  ? TransformRichText<{
      [K in keyof TShape]: InferFieldWithExternals<TShape[K]>
    }> &
      (ShapeExternalOverloads<TShape> extends never
        ? object
        : { refetch: RefetchFn<TShape> }) &
      ([S[keyof S]] extends [never] ? object : { slots: InferSlots<S> }) &
      EditorApiRefProp<T>
  : never

export type MetaPropsOf<TMeta> =
  TMeta extends z.ZodObject<infer TShape extends z.ZodRawShape>
    ? TransformRichText<{
        [K in keyof TShape]: InferFieldWithExternals<TShape[K]>
      }>
    : never

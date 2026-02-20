import type { ReactNode } from 'react'
import type { z } from 'zod'
import type { InferSlots, SlotDef } from './component'
import type { ProseMirrorNode } from './prosemirror'
import type { ExternalField } from './types'

declare const externalDataPhantom: unique symbol

export interface ZodExternalField<TData = unknown> {
  readonly [externalDataPhantom]: TData
}

type TransformRichText<T> = T extends ProseMirrorNode
  ? ReactNode
  : T extends (infer U)[]
    ? TransformRichText<U>[]
    : T extends object
      ? { [K in keyof T]: TransformRichText<T[K]> }
      : T

type InferFieldWithExternals<T> =
  T extends ZodExternalField<infer TData>
    ? T extends z.ZodObject<infer S extends z.ZodRawShape>
      ? ExternalField<TData, z.infer<z.ZodObject<S>>>
      : ExternalField<TData>
    : T extends z.ZodObject<infer S extends z.ZodRawShape>
      ? { [K in keyof S]: InferFieldWithExternals<S[K]> }
      : T extends z.ZodTypeAny
        ? z.infer<T>
        : unknown

export type PropsOf<T> = T extends {
  props: z.ZodObject<infer TShape extends z.ZodRawShape>
  slots?: infer S extends Record<string, SlotDef>
}
  ? TransformRichText<{
      [K in keyof TShape]: InferFieldWithExternals<TShape[K]>
    }> &
      (keyof S extends never ? object : { slots: InferSlots<S> })
  : never

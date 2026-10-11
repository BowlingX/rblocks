import type * as z from 'zod'

import type { LookupFieldSchema } from './fields/lookup.js'
import type { Indexed, IndexFlag, WithIndex } from './indexed.js'
import type { InferLookupValue, LookupContract } from './lookups.js'
import type {
  BaseFieldMeta,
  CustomControlMeta,
  IndexableFieldMeta,
} from './types.js'

import { buildLookupField, type LookupFieldOptions } from './fields/lookup.js'
import { registerCmsMeta } from './registry.js'

export type ControlRegistry = Record<
  string,
  { value: unknown; options?: unknown }
>

type IsExact<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false

type InferOptions<V, O> =
  IsExact<O, Record<string, unknown>> extends true
    ? { value: V }
    : { value: V; options: O }

type InferControlRegistry<M> = {
  // oxlint-disable-next-line typescript/no-explicit-any
  [K in keyof M & string]: M[K] extends (props: infer P, ...args: any[]) => any
    ? P extends { value: infer V; options?: infer O }
      ? InferOptions<V, Exclude<O, undefined>>
      : P extends { value: infer V }
        ? { value: V }
        : { value: unknown }
    : { value: unknown }
}

type CompatibleControlNames<
  R extends ControlRegistry,
  V,
> = keyof R extends infer K
  ? K extends string
    ? R[K] extends { value: (infer CV) | undefined }
      ? [V] extends [CV]
        ? [CV] extends [V]
          ? K
          : never
        : never
      : never
    : never
  : never

type ControlConfig<R extends ControlRegistry, V> = [
  CompatibleControlNames<R, V>,
] extends [never]
  ? {
      name: 'ERROR: no control in registry has a compatible value type for this field'
    }
  : {
      [K in CompatibleControlNames<R, V>]: {
        name: K
      } & (R[K] extends { options: infer O }
        ? {} extends O
          ? { options?: O }
          : { options: O }
        : {})
    }[CompatibleControlNames<R, V>]

interface CustomFieldMeta<R extends ControlRegistry, V>
  extends BaseFieldMeta, IndexableFieldMeta {
  control: ControlConfig<R, V>
}

// oxlint-disable-next-line typescript/no-explicit-any
type ControlComponentMap = Record<string, (props: any, ...args: any[]) => any>

export type InferRegistryType<M extends ControlComponentMap> =
  InferControlRegistry<M>

type LookupControlMeta<R extends ControlRegistry, V> = Omit<
  LookupFieldOptions,
  'searchPrompt'
> & {
  control: ControlConfig<R, V>
}

export interface CustomFieldBuilder<R extends ControlRegistry> {
  <T extends z.ZodType, const TIndex extends IndexFlag = undefined>(
    schema: T,
    meta: WithIndex<CustomFieldMeta<R, z.infer<T>>, TIndex>,
  ): Indexed<T, TIndex, NonNullable<z.output<T>>>
  /** A lookup field rendered by a custom control, which receives the lookup handle; required for object values. */
  lookup<C extends LookupContract, const TIndex extends IndexFlag = undefined>(
    contract: C,
    meta: WithIndex<LookupControlMeta<R, InferLookupValue<C>>, TIndex> & {
      multiple?: false
    },
  ): LookupFieldSchema<C, TIndex, false>
  lookup<C extends LookupContract, const TIndex extends IndexFlag = undefined>(
    contract: C,
    meta: WithIndex<LookupControlMeta<R, InferLookupValue<C>[]>, TIndex> & {
      multiple: true
    },
  ): LookupFieldSchema<C, TIndex, true>
}

export function createCustomField<
  M extends ControlRegistry | ControlComponentMap,
>(): CustomFieldBuilder<
  M extends ControlRegistry ? M : InferControlRegistry<M>
> {
  return Object.assign(
    (schema: z.ZodType, meta: BaseFieldMeta & { control: CustomControlMeta }) =>
      registerCmsMeta(schema.clone(), meta),
    { lookup: buildLookupField },
  ) as unknown as CustomFieldBuilder<ControlRegistry>
}

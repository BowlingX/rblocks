import type { z } from 'zod'
import { field } from './fields'
import type {
  ArrayFieldMeta,
  BooleanFieldMeta,
  ColorBaseOptions,
  ColorLikeValue,
  ColorPreset,
  DateFieldMeta,
  EnumBaseOptions,
  EnumOption,
  ImageFieldMeta,
  NumberFieldMeta,
  ObjectFieldMeta,
  RichTextFieldMeta,
  TextFieldMeta,
} from './types'

export type ControlRegistry = Record<
  string,
  { value: unknown; options?: unknown }
>

type InferControlRegistry<M> = {
  // biome-ignore lint/suspicious/noExplicitAny: structural inference from component props
  [K in keyof M & string]: M[K] extends (props: infer P, ...args: any[]) => any
    ? P extends { value: infer V }
      ? { value: V }
      : { value: unknown }
    : { value: unknown }
}

type CompatibleControlNames<
  R extends ControlRegistry,
  V,
> = keyof R extends infer K
  ? K extends string
    ? R[K] extends { value: infer CV }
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
        ? undefined extends O
          ? { options?: O }
          : { options: O }
        : { options?: never })
    }[CompatibleControlNames<R, V>]

type WithControl<R extends ControlRegistry, V, M> = M & {
  control: ControlConfig<R, V>
}

export interface CustomField<R extends ControlRegistry> {
  string: (meta: WithControl<R, string, TextFieldMeta>) => z.ZodString

  email: (meta: WithControl<R, string, TextFieldMeta>) => z.ZodString
  url: (meta: WithControl<R, string, TextFieldMeta>) => z.ZodString
  uuid: (meta: WithControl<R, string, TextFieldMeta>) => z.ZodString
  ipv4: (meta: WithControl<R, string, TextFieldMeta>) => z.ZodString
  ipv6: (meta: WithControl<R, string, TextFieldMeta>) => z.ZodString
  duration: (meta: WithControl<R, string, TextFieldMeta>) => z.ZodString
  cuid: (meta: WithControl<R, string, TextFieldMeta>) => z.ZodString
  cuid2: (meta: WithControl<R, string, TextFieldMeta>) => z.ZodString
  ulid: (meta: WithControl<R, string, TextFieldMeta>) => z.ZodString
  base64: (meta: WithControl<R, string, TextFieldMeta>) => z.ZodString
  nanoid: (meta: WithControl<R, string, TextFieldMeta>) => z.ZodString

  number: (meta: WithControl<R, number, NumberFieldMeta>) => z.ZodNumber

  boolean: (
    meta: WithControl<R, boolean, BooleanFieldMeta>,
  ) => z.ZodDefault<z.ZodBoolean>

  enum: {
    <const T extends EnumOption>(
      options: WithControl<R, string, EnumBaseOptions> & {
        options: readonly T[]
      },
    ): z.ZodEnum<{ [K in T['value']]: K }>
    <const T extends string>(
      options: WithControl<R, string, EnumBaseOptions> & {
        options: readonly T[]
      },
    ): z.ZodEnum<{ [K in T]: K }>
  }

  object: <T extends z.ZodRawShape>(
    shape: T,
    meta: WithControl<R, z.infer<z.ZodObject<T>>, ObjectFieldMeta>,
  ) => z.ZodObject<T>

  array: <T extends z.ZodTypeAny>(
    item: T,
    meta: WithControl<R, z.infer<z.ZodArray<T>>, ArrayFieldMeta>,
  ) => z.ZodArray<T>

  color: {
    <const T extends ColorPreset>(
      options: WithControl<R, string, ColorBaseOptions> & {
        presets: readonly T[]
        presetsOnly: false
      },
    ): z.ZodType<ColorLikeValue>
    <const T extends ColorPreset>(
      options: WithControl<R, string, ColorBaseOptions> & {
        presets: readonly T[]
        presetsOnly?: true
      },
    ): z.ZodEnum<{ [K in T['value']]: K }>
    (
      options: WithControl<R, string, ColorBaseOptions>,
    ): z.ZodType<ColorLikeValue>
  }

  richtext: (
    meta: WithControl<R, unknown, Omit<RichTextFieldMeta, 'widget' | 'yjs'>>,
  ) => z.ZodType

  image: (
    meta: WithControl<R, unknown, Omit<ImageFieldMeta, 'widget'>>,
  ) => z.ZodType

  date: (
    meta: WithControl<R, string, Omit<DateFieldMeta, 'widget'>>,
  ) => z.ZodString

  datetime: (
    meta: WithControl<R, string, Omit<DateFieldMeta, 'widget'>>,
  ) => z.ZodString
}

export function createCustomField<
  // biome-ignore lint/suspicious/noExplicitAny: accepts any control component map
  M extends Record<string, (props: any, ...args: any[]) => any>,
>(_controls: M): CustomField<InferControlRegistry<M>> {
  return field as unknown as CustomField<InferControlRegistry<M>>
}

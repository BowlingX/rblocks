import type { EnumBaseOptions } from '@rblocks/core/schema'
import type { EnumOption } from '@rblocks/core/schema'
export type { EnumOption }

export type {
  ArrayFieldMeta,
  BaseFieldMeta,
  BooleanFieldMeta,
  ColorFieldMeta,
  ComponentSchemaInput,
  DateFieldMeta,
  DiscriminatedUnionFieldMeta,
  ExternalFieldMeta,
  ImageFieldMeta,
  NumberFieldMeta,
  ObjectFieldMeta,
  RichTextFieldMeta,
  RichTextNodeClasses,
  SlotDef,
  TextFieldMeta,
  UnionFieldMeta,
} from '@rblocks/core/schema'

export type EnumFieldOptions<T extends string> = EnumBaseOptions & {
  options: readonly (string | EnumOption<T>)[]
}

import type { DocumentMetas } from '@rblocks/core/content'
import type {
  CollectionPickOptions as CoreCollectionPickOptions,
  CollectionQueryOptions as CoreCollectionQueryOptions,
  DocumentQueryOptions as CoreDocumentQueryOptions,
} from '@rblocks/core/fields'
import type {
  CollectionSchema,
  EnumBaseOptions,
  EnumOption,
  LookupConfig as LookupContractConfig,
} from '@rblocks/core/schema'
export type { EnumOption }

export type LookupConfig = Omit<LookupContractConfig, never>

export type {
  ArrayFieldMeta,
  BaseFieldMeta,
  BooleanFieldMeta,
  CollectionSchema,
  ColorFieldMeta,
  ComponentSchemaInput,
  DateFieldMeta,
  DocumentSchemaInput,
  DiscriminatedUnionFieldMeta,
  ExternalFieldMeta,
  LookupFieldOptions,
  NumberFieldMeta,
  SliderFieldMeta,
  ObjectFieldMeta,
  RichTextFieldMeta,
  RichTextNodeClasses,
  SlotDef,
  TextFieldMeta,
  UnionFieldMeta,
} from '@rblocks/core/schema'

export type {
  ComponentEditorConfig,
  EditorAction,
  EditorActionContext,
  EditorApiDecl,
  EditorWritableProps,
  KnobPlacement,
  KnobSide,
  SpacingKnob,
} from '@rblocks/core/schema'

export type {
  AssetFieldOptions,
  AssetListFieldOptions,
  LinkFieldOptions,
  ReferenceFieldOptions,
} from '@rblocks/core/fields'

export type EnumFieldOptions<T extends string> = EnumBaseOptions & {
  options: readonly (string | EnumOption<T>)[]
}

export type CollectionQueryOptions = CoreCollectionQueryOptions<
  CollectionSchema,
  string,
  string,
  string,
  string,
  string
>

export type CollectionPickOptions = CoreCollectionPickOptions<
  string,
  string,
  string
>

export type DocumentQueryOptions = CoreDocumentQueryOptions<
  DocumentMetas,
  string,
  '$ancestors',
  string
>

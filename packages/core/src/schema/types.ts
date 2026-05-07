import { ReactNode } from 'react'

export type ColorLikeValue =
  | `#${string}`
  | `rgb(${string})`
  | `rgba(${string})`
  | `hsl(${string})`
  | `hsla(${string})`
  | `var(${string})`
  | 'transparent'
  | 'currentColor'
  | 'inherit'

export type SwatchColor =
  | `#${string}`
  | `rgb(${string})`
  | `rgba(${string})`
  | `hsl(${string})`
  | `hsla(${string})`
  | 'transparent'

export interface ColorPreset<Value extends string = ColorLikeValue> {
  readonly value: Value
  readonly label: string
  readonly swatch?: SwatchColor
}

export type ExtractPresetValue<T> = T extends ColorPreset<infer V> ? V : never

export interface YjsFieldHandler<TYjsType = unknown> {
  /** Create the Y.js structure for this field */
  init: () => TYjsType
  /** Check if a Y.js value matches this field type */
  isMatch: (value: unknown) => value is TYjsType
}

/**
 * Note: `label` map's to `title` within a JSONSchema
 */
export interface JsonSchemaAnnotations {
  /** Label shown in the UI for this field. */
  label?: string
  /** Description shown in a tooltip (for fields) or inline (e.g. for objects) */
  description?: string
}

export interface BaseFieldMeta extends JsonSchemaAnnotations {
  /** Placeholder text that is shown when the field is empty, for `booleans`, this will add another label next to the switch */
  placeholder?: string
  /** @internal Y.js-specific initialization and handling; Usually this does not need to be touched for building fields. */
  yjs?: YjsFieldHandler
}

export interface TextFieldMeta extends BaseFieldMeta {
  widget?: 'text'
}

export interface NumberFieldMeta extends BaseFieldMeta {
  widget?: 'number'
}

export interface BooleanFieldMeta extends BaseFieldMeta {
  widget?: 'switch'
}

export interface EnumOption<T extends string = string> {
  readonly value: T
  readonly label: ReactNode
}

export interface EnumFieldMeta extends BaseFieldMeta {
  widget?: 'select' | 'combobox' | 'radio'
  enumNames?: ReactNode[]
}

export type EnumBaseOptions = Omit<EnumFieldMeta, 'enumNames'>

export interface ColorFieldMeta extends BaseFieldMeta {
  widget: 'color'
  presets: readonly ColorPreset[]
  presetsOnly?: boolean
  format?: 'hex' | 'rgb' | 'hsl'
}

export type ColorBaseOptions = Omit<
  ColorFieldMeta,
  'widget' | 'presets' | 'presetsOnly'
>

export interface DateFieldMeta extends BaseFieldMeta {
  widget: 'date' | 'datetime'
  minDate?: string
  maxDate?: string
}

/** Class names to apply to TipTap nodes */
export interface RichTextNodeClasses {
  paragraph?: string
  heading?: string
  bulletList?: string
  orderedList?: string
  listItem?: string
  blockquote?: string
  codeBlock?: string
  hardBreak?: string
  /** Class for inline-mode span wrapper */
  inlineSpan?: string
  /** Class for images */
  image?: string
}

/** Configuration for single block mode */
export type SingleBlockConfig =
  | { tag: 'paragraph' }
  | { tag: 'heading' }
  | { tag: 'inline' }

type RichTextMarkItem = 'bold' | 'italic' | 'strike' | 'code' | 'highlight'
type RichTextAlignItem =
  | 'alignLeft'
  | 'alignCenter'
  | 'alignRight'
  | 'alignJustify'
type RichTextListItem = 'bulletList' | 'orderedList'
type RichTextBlockItem = 'blockquote' | 'codeBlock'
type RichTextStructuralItem = 'heading'
type RichTextSeparator = 'separator'

/**
 * Allowed bubble-menu toolbar items per `singleBlock` mode.
 * - `inline`: marks only (no block, so no alignment or structural commands)
 * - `paragraph`: marks + alignment
 * - `heading`: marks + alignment + heading-level select
 * - undefined (multi-block): everything
 */
export type RichTextToolbarItemFor<S extends SingleBlockConfig | undefined> =
  S extends { tag: 'inline' }
    ? RichTextMarkItem | RichTextSeparator
    : S extends { tag: 'paragraph' }
      ? RichTextMarkItem | RichTextAlignItem | RichTextSeparator
      : S extends { tag: 'heading' }
        ?
            | RichTextMarkItem
            | RichTextAlignItem
            | RichTextStructuralItem
            | RichTextSeparator
        :
            | RichTextMarkItem
            | RichTextAlignItem
            | RichTextListItem
            | RichTextBlockItem
            | RichTextStructuralItem
            | RichTextSeparator

export type RichTextToolbarItem = RichTextToolbarItemFor<
  SingleBlockConfig | undefined
>

export interface RichTextFieldMeta<
  S extends SingleBlockConfig | undefined = SingleBlockConfig | undefined,
> extends BaseFieldMeta {
  widget: 'richtext'
  /**
   * Bubble-menu toolbar config. Omit (or pass `'auto'`) to derive items from
   * the editor's registered extensions and `singleBlock` mode. Pass a readonly
   * array to pick exact items in order; the allowed item set narrows with
   * `singleBlock` so invalid combinations fail at compile time.
   */
  toolbar?: 'auto' | readonly RichTextToolbarItemFor<S>[]
  /** Class names to apply to rendered nodes */
  nodeClasses?: RichTextNodeClasses
  /** Limit editor to a single block. Specify tag type and options. */
  singleBlock?: S
  /** Class name to apply to the editor wrapper element */
  wrapperClass?: string
}

export interface ImageFieldMeta extends BaseFieldMeta {
  widget: 'image'
  accept?: string[]
  maxSize?: number
}

export interface ObjectFieldMeta extends BaseFieldMeta {
  widget?: 'object' | 'collapsed'
}

export interface ArrayFieldMeta extends BaseFieldMeta {
  widget?: 'array'
  uniqueItems?: boolean
}

export interface DiscriminatedUnionFieldMeta<
  TOptionKey extends string = string,
> extends BaseFieldMeta {
  widget?: undefined
  discriminatorKey: string
  discriminatorLabel?: string
  optionLabels?: Partial<Record<TOptionKey, string>>
}

export interface UnionFieldMeta extends BaseFieldMeta {
  widget?: undefined
  optionLabels?: string[]
}

export type ExternalRefetchMode = 'initial' | 'always'

export type ExternalFieldStatus = 'loading' | 'resolved' | 'error'

export interface ExternalField<
  TData = unknown,
  TInput = Record<string, unknown>,
> {
  input: TInput
  status: ExternalFieldStatus
  data: TData | undefined
  error: unknown
}

export interface ExternalFieldMeta extends Pick<BaseFieldMeta, 'yjs'> {
  widget: 'external'
  /**
   * The name of the resolver function to use.
   */
  resolver: string
  /**
   * Define the refetch mode for this field when using within the editor. `always` will refetch the field on every change, `initial` will only refetch the field on initial load.
   */
  refetch?: ExternalRefetchMode
}

export type CMSFieldMeta =
  | TextFieldMeta
  | NumberFieldMeta
  | BooleanFieldMeta
  | EnumFieldMeta
  | ColorFieldMeta
  | DateFieldMeta
  | RichTextFieldMeta
  | ImageFieldMeta
  | ObjectFieldMeta
  | ArrayFieldMeta
  | DiscriminatedUnionFieldMeta
  | UnionFieldMeta
  | ExternalFieldMeta

export interface CustomControlMeta {
  readonly name: string
  readonly options?: unknown
}

export type CMSFieldMetaWithControl = CMSFieldMeta & {
  control?: CustomControlMeta
}

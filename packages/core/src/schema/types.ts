import type { ReactNode } from 'react'

import type {
  AssetKind,
  ImageDeliveryConfig,
  ImageDeliveryConfigInput,
} from '#cms/assets/delivery-config.js'

import type { LookupMode } from './lookups.js'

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

/** Names the Y.js structure a field is stored as; the editor's Y.js layer owns the construction. */
export type YjsFieldType = 'xmlFragment'

export interface YjsFieldHandler<TYjsType = unknown> {
  /** Create the Y.js structure for this field */
  init: () => TYjsType
}

/** `label` maps to `title` within a JSONSchema. */
export interface JsonSchemaAnnotations {
  /** Label shown in the UI for this field. */
  label?: string
  /** Description shown in a tooltip (for fields) or inline (e.g. for objects) */
  description?: string
}

export interface BaseFieldMeta extends JsonSchemaAnnotations {
  /** Placeholder text that is shown when the field is empty, for `booleans`, this will add another label next to the switch */
  placeholder?: string
  /** Where the label is placed relative to the control. Defaults to `'side'`. */
  labelPosition?: 'side' | 'top'
  readonly?: boolean
  /** @internal Y.js-backed field; the editor's Y.js layer builds the structure. */
  yjs?: YjsFieldType
}

export interface IndexableFieldMeta {
  /** Includes the value in fulltext search; defaults to `true` for plain text and richtext. */
  search?: boolean
  /** Collection fields only: makes the field filterable and sortable; `'unique'` also enforces unique values. */
  index?: boolean | 'unique'
}

export interface TextFieldMeta extends BaseFieldMeta, IndexableFieldMeta {
  widget?: 'text' | 'password' | 'hidden' | 'textarea'
  /** Monospaced text, for ids, keys or JSON. */
  mono?: boolean
  /** Adds a copy button; pair with `readonly` for ids, URLs or one-time secrets. */
  copy?: boolean
  /** Autocomplete hint forwarded to the input element (e.g. `new-password`) */
  autocomplete?: AutoFill
  /** For password fields: a value is already stored, so the input starts as a "replace" affordance. */
  secretIsSet?: boolean
}

export interface NumberFieldMeta extends BaseFieldMeta, IndexableFieldMeta {
  widget?: 'number'
  /** Short unit suffix rendered at the end of the field (e.g. `px`) */
  unit?: string
}

/** `field.number` options for a slider; the bounds and step become the schema's `minimum`, `maximum` and `multipleOf`. */
export interface SliderFieldMeta extends Omit<NumberFieldMeta, 'widget'> {
  widget: 'slider'
  /** The lowest value, at the start of the track. */
  min: number
  /** The highest value, at the end of the track. */
  max: number
  /** The distance between values; defaults to 1 for integers, otherwise a hundredth of the range. */
  step?: number
}

/** The meta a slider keeps once its bounds and step are schema checks. */
type StoredSliderFieldMeta = Omit<SliderFieldMeta, 'min' | 'max' | 'step'>

export interface BooleanFieldMeta extends BaseFieldMeta, IndexableFieldMeta {
  widget?: 'switch'
}

export interface EnumOption<T extends string = string> {
  readonly value: T
  readonly label: ReactNode
  readonly description?: ReactNode
}

export interface EnumFieldMeta extends BaseFieldMeta, IndexableFieldMeta {
  widget?: 'select' | 'combobox' | 'radio'
  enumNames?: ReactNode[]
  enumDescriptions?: ReactNode[]
}

export type EnumBaseOptions = Omit<
  EnumFieldMeta,
  'enumNames' | 'enumDescriptions'
>

export interface ColorFieldMeta extends BaseFieldMeta, IndexableFieldMeta {
  widget: 'color'
  presets: readonly ColorPreset[]
  presetsOnly?: boolean
  format?: 'hex' | 'rgb' | 'hsl'
}

export type ColorBaseOptions = Omit<
  ColorFieldMeta,
  'widget' | 'presets' | 'presetsOnly'
>

export interface DateFieldMeta extends BaseFieldMeta, IndexableFieldMeta {
  widget: 'date' | 'datetime'
  clearable?: boolean
  /** The earliest date the picker offers, as an ISO date or date-time. */
  minDate?: string
  /** The latest date the picker offers, as an ISO date or date-time. */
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
  inlineSpan?: string
  asset?: string
  /** The `<figure>` around an asset when the field sets `figure: true`. */
  assetFigure?: string
  assetCaption?: string
  link?: string
  table?: string
  tableRow?: string
  tableHeader?: string
  tableCell?: string
}

export type SingleBlockConfig =
  | { tag: 'paragraph' }
  | { tag: 'heading' }
  | { tag: 'inline' }

export type RichTextMarkItem =
  | 'bold'
  | 'italic'
  | 'strike'
  | 'code'
  | 'highlight'
  | 'link'
export type RichTextAlignItem =
  | 'alignLeft'
  | 'alignCenter'
  | 'alignRight'
  | 'alignJustify'
export type RichTextListItem = 'bulletList' | 'orderedList'
export type RichTextBlockItem =
  | 'blockquote'
  | 'codeBlock'
  | 'editImage'
  | 'assetCaption'
export type RichTextStructuralItem = 'tags'
export type RichTextSeparator = 'separator'

type GroupableFamily = 'align' | 'list'

type GroupableFamilyOf<I> = I extends RichTextAlignItem
  ? 'align'
  : I extends RichTextListItem
    ? 'list'
    : 'none'

type FamilyForEntry<H> = H extends readonly (infer Item)[]
  ? GroupableFamilyOf<Item>
  : GroupableFamilyOf<H>

/** Atomic toolbar items allowed per `singleBlock` mode. */
export type RichTextToolbarAtomFor<S extends SingleBlockConfig | undefined> =
  S extends { tag: 'inline' }
    ? RichTextMarkItem | RichTextSeparator
    : S extends { tag: 'paragraph' }
      ? RichTextMarkItem | RichTextAlignItem | RichTextSeparator
      : S extends { tag: 'heading' }
        ? | RichTextMarkItem
          | RichTextAlignItem
          | RichTextStructuralItem
          | RichTextSeparator
        : | RichTextMarkItem
          | RichTextAlignItem
          | RichTextListItem
          | RichTextBlockItem
          | RichTextStructuralItem
          | RichTextSeparator

export type RichTextToolbarItem = RichTextToolbarAtomFor<
  SingleBlockConfig | undefined
>

/** Homogeneous align- or list-item group rendered as one radio ToggleGroup. */
export type RichTextToolbarGroupFor<S extends SingleBlockConfig | undefined> =
  | readonly [
      RichTextAlignItem & RichTextToolbarAtomFor<S>,
      ...(RichTextAlignItem & RichTextToolbarAtomFor<S>)[],
    ]
  | readonly [
      RichTextListItem & RichTextToolbarAtomFor<S>,
      ...(RichTextListItem & RichTextToolbarAtomFor<S>)[],
    ]

export type RichTextToolbarEntryFor<S extends SingleBlockConfig | undefined> =
  | RichTextToolbarAtomFor<S>
  | RichTextToolbarGroupFor<S>

/** Rejects multiple top-level same-family atoms; same family must group. */
export type ValidateRichTextToolbar<
  T extends readonly unknown[],
  Original extends readonly unknown[] = T,
  Used extends GroupableFamily = never,
> = T extends readonly [infer Head, ...infer Tail extends readonly unknown[]]
  ? FamilyForEntry<Head> extends 'none'
    ? ValidateRichTextToolbar<Tail, Original, Used>
    : FamilyForEntry<Head> extends Used
      ? readonly [
          'Error: multiple top-level items of family must be inside one group',
          FamilyForEntry<Head>,
        ]
      : ValidateRichTextToolbar<
          Tail,
          Original,
          Used | (FamilyForEntry<Head> & GroupableFamily)
        >
  : Original

export type RichTextToolbarConfig<S extends SingleBlockConfig | undefined> =
  | 'auto'
  | readonly RichTextToolbarEntryFor<S>[]

/** The asset metadata keys one placement may override, stamped by `createAssetField(schema)`. */
export interface AssetOverridesMeta {
  keys: readonly string[]
  /** The zod object validating a stored `metadata` override: the picked keys, all optional, nothing else. Typed structurally because registry meta cannot hold zod types. */
  schema: {
    safeParse: (value: unknown) => { success: boolean }
    shape: Record<string, object>
  }
}

export interface RichTextAssetsMeta {
  /** Restrict which asset kinds may be inserted. Enforced in the picker. */
  accept?: AssetKind[]
  /** Image delivery: responsive `widths` plus raw imgproxy `transform` options. */
  image?: ImageDeliveryConfig
  /** Offer per-placement crop, focal point and orientation. Defaults to `true`. */
  imageEdit?: boolean
  /** Derives `alt` and `caption` from the asset record; typed by `asset.placement()`. */
  map?: (source: never) => unknown
  /** Wraps every asset in a `<figure>` with a `<figcaption>`, hidden while there is no caption. */
  figure?: boolean
  /** Offers a per-placement caption override; `figure` implies it. */
  caption?: boolean
  /** @internal Set by `asset.placement({ overridable })`. */
  overrides?: AssetOverridesMeta
}

/** Inline asset settings of a richtext field, before `image` is serialized. */
export interface RichTextAssetsInput extends Pick<
  RichTextAssetsMeta,
  'accept' | 'imageEdit'
> {
  image?: ImageDeliveryConfigInput
}

declare const placementBrand: unique symbol

/** Reusable asset settings built by `asset.placement()`, shared by `asset()` and `field.richtext()`. */
export interface AssetPlacement<TMeta = unknown> extends Omit<
  RichTextAssetsMeta,
  'figure'
> {
  readonly [placementBrand]: TMeta
}

export interface RichTextTablesMeta {
  /**
   * Any CSS color, also `var(--brand)`, stored as written. A set of tints when
   * omitted, none when empty.
   */
  colors?: readonly ColorPreset<string>[]
}

export interface RichTextFieldMeta<
  S extends SingleBlockConfig | undefined = SingleBlockConfig | undefined,
>
  extends BaseFieldMeta, Pick<IndexableFieldMeta, 'search'> {
  widget: 'richtext'
  /**
   * Allowed editor features in toolbar render order. Drives **both** the
   * toolbar and the editor's Tiptap schema (in combination with `singleBlock` configuration).
   *
   * `'auto'` (or omit) enables every feature. Group multiple align/list items
   * via a nested array: `['bold', ['alignLeft', 'alignRight']]`. Pass an empty
   * array (`[]`) to disable both the toolbar and all optional features.
   */
  features?: RichTextToolbarConfig<S>
  /** Class names to apply to rendered nodes */
  nodeClasses?: RichTextNodeClasses
  /** Limit editor to a single block. Specify tag type and options. */
  singleBlock?: S
  /**
   * Enables inserting gallery assets as block nodes. Restrict kinds via
   * `accept`; `image` configures delivery (responsive `widths` plus raw
   * imgproxy `transform` options).
   */
  assets?: RichTextAssetsMeta
  /** Enables tables, which a field without it only shows. Pass `{}` for the defaults. */
  tables?: RichTextTablesMeta
}

export type ObjectDescriptionVariant = 'info' | 'warning'

export interface ObjectFieldMeta extends BaseFieldMeta {
  /** `collapsed` starts the group closed; `plain` drops the collapsible entirely. */
  widget?: 'object' | 'collapsed' | 'plain'
  /** Shows the description as an alert of this variant: a banner across a collapsible group, inline for `plain`. */
  descriptionVariant?: ObjectDescriptionVariant
}

export interface ArrayFieldMeta<
  TItemKey extends string = string,
> extends BaseFieldMeta {
  widget?: 'array'
  uniqueItems?: boolean
  /** Whether the array shows a per-item copy button. Defaults to `true`. */
  copyable?: boolean
  /** Whether items can be reordered by dragging. Defaults to `true`. */
  orderable?: boolean
  /** Text property of the item used as the collapsed row label. Defaults to the first non-empty text property in schema order. */
  previewField?: TItemKey
}

export interface DiscriminatedUnionFieldMeta<
  TOptionKey extends string = string,
> extends BaseFieldMeta {
  /**
   * How the group renders once the union is transformed into an object.
   * Omit for the default collapsible; `plain` drops it, `collapsed` starts
   * closed. The discriminator's own control is `discriminatorWidget`.
   */
  widget?: Extract<ObjectFieldMeta['widget'], 'plain' | 'collapsed'>
  discriminatorKey: string
  discriminatorLabel?: string
  discriminatorDescription?: string
  /** Control for the discriminator. Defaults to a select; ignored for a boolean discriminator. */
  discriminatorWidget?: EnumFieldMeta['widget']
  optionLabels?: Partial<Record<TOptionKey, string>>
}

export interface UnionFieldMeta extends BaseFieldMeta {
  widget?: undefined
  optionLabels?: string[]
}

export type ExternalRefetchMode = 'initial' | 'always'

export type ExternalFieldStatus = 'loading' | 'resolved' | 'error'

export declare const externalFieldBrand: unique symbol

export interface ExternalField<
  TData = unknown,
  TInput = Record<string, unknown>,
> {
  /** @internal Keeps `data` as the resolver returns it. */
  readonly [externalFieldBrand]?: true
  input: TInput
  status: ExternalFieldStatus
  data: TData | undefined
  error: unknown
}

export interface ExternalFieldMeta extends Pick<
  BaseFieldMeta,
  'yjs' | 'labelPosition'
> {
  widget: 'external'
  resolver: string
  /** Refetch mode within the editor: `always` refetches on every change, `initial` only on load. */
  refetch?: ExternalRefetchMode
  /** @internal Static, serializable config merged into every resolver input for this field (cache-keyed). */
  resolverConfig?: unknown
  /** @internal In-memory projection applied to the resolved data before it reaches the component. */
  select?: ExternalFieldSelect
  /** @internal Set by `asset({ overridable })`. */
  overrides?: AssetOverridesMeta
}

export type ExternalFieldSelect = (resolved: unknown, input: unknown) => unknown

export interface LookupFieldMeta extends BaseFieldMeta, IndexableFieldMeta {
  widget: 'lookup'
  /** The lookup contract the value comes from. */
  lookup: { name: string; mode: LookupMode }
  /** Stores a list of values instead of a single one. */
  multiple?: boolean
  /** Search lookups only: hint in the open popup before anything is typed, e.g. what to search by. */
  searchPrompt?: string
}

export type CMSFieldMeta =
  | TextFieldMeta
  | NumberFieldMeta
  | StoredSliderFieldMeta
  | BooleanFieldMeta
  | EnumFieldMeta
  | ColorFieldMeta
  | DateFieldMeta
  | RichTextFieldMeta
  | ObjectFieldMeta
  | ArrayFieldMeta
  | DiscriminatedUnionFieldMeta
  | UnionFieldMeta
  | ExternalFieldMeta
  | LookupFieldMeta

export interface CustomControlMeta {
  readonly name: string
  readonly options?: unknown
}

export type CMSFieldMetaWithControl = CMSFieldMeta & {
  control?: CustomControlMeta
}

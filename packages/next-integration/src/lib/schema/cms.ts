import type { ReactNode } from 'react';
import * as Y from 'yjs';
import { z } from 'zod';

// =============================================================================
// Y.js Field Handler
// =============================================================================

export interface YjsFieldHandler<TYjsType = unknown> {
  /** Create the Y.js structure for this field */
  init: () => TYjsType;
  /** Check if a Y.js value matches this field type */
  isMatch: (value: unknown) => value is TYjsType;
}

// =============================================================================
// Base Field Meta with optional Y.js handler
// =============================================================================

interface BaseFieldMeta {
  label?: string;
  description?: string;
  /** Optional Y.js-specific initialization and handling */
  yjs?: YjsFieldHandler;
}

interface TextFieldMeta extends BaseFieldMeta {
  widget?: 'text' | 'textarea';
  placeholder?: string;
  maxLength?: number;
}

interface NumberFieldMeta extends BaseFieldMeta {
  widget?: 'number' | 'slider' | 'range';
  min?: number;
  max?: number;
  step?: number;
}

interface BooleanFieldMeta extends BaseFieldMeta {
  widget?: 'checkbox' | 'switch';
}

interface EnumFieldMeta extends BaseFieldMeta {
  widget?: 'select' | 'radio' | 'segmented';
}

interface ColorFieldMeta extends BaseFieldMeta {
  widget: 'color';
  format?: 'hex' | 'rgb' | 'hsl';
}

interface DateFieldMeta extends BaseFieldMeta {
  widget: 'date' | 'datetime';
  minDate?: string;
  maxDate?: string;
}

/** Class names to apply to TipTap nodes */
export interface RichTextNodeClasses {
  paragraph?: string;
  heading?: string;
  bulletList?: string;
  orderedList?: string;
  listItem?: string;
  blockquote?: string;
  codeBlock?: string;
  hardBreak?: string;
}

/** Configuration for single block mode */
export type SingleBlockConfig = { tag: 'paragraph' } | { tag: 'heading' };

interface RichTextFieldMeta extends BaseFieldMeta {
  widget: 'richtext';
  toolbar?: ('bold' | 'italic' | 'link' | 'heading')[];
  placeholder?: string;
  /** Class names to apply to rendered nodes */
  nodeClasses?: RichTextNodeClasses;
  /** Limit editor to a single block. Specify tag type and options. */
  singleBlock?: SingleBlockConfig;
}

interface ImageFieldMeta extends BaseFieldMeta {
  widget: 'image';
  accept?: string[];
  maxSize?: number;
}

interface ObjectFieldMeta extends BaseFieldMeta {
  widget?: 'object' | 'collapsed';
}

interface ArrayFieldMeta extends BaseFieldMeta {
  widget?: 'array' | 'tags';
  minItems?: number;
  maxItems?: number;
}

// Union of all field metas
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
  | ArrayFieldMeta;

export const cms = z.registry<CMSFieldMeta>();

// =============================================================================
// ProseMirror JSON Schema
// =============================================================================

/** Zod schema for ProseMirror marks */
export const proseMirrorMarkSchema = z.object({
  type: z.string(),
  attrs: z.record(z.string(), z.unknown()).optional(),
});

/** Zod schema for ProseMirror nodes (recursive) */
export const proseMirrorNodeSchema: z.ZodType<ProseMirrorNode> = z.lazy(() =>
  z.object({
    type: z.string(),
    content: z.array(proseMirrorNodeSchema).optional(),
    text: z.string().optional(),
    attrs: z.record(z.string(), z.unknown()).optional(),
    marks: z.array(proseMirrorMarkSchema).optional(),
  }),
);

/** Minimal ProseMirror mark structure */
export interface ProseMirrorMark {
  type: string;
  attrs?: Record<string, unknown>;
}

/** Minimal ProseMirror node structure - allows additional properties */
export interface ProseMirrorNode {
  type: string;
  content?: ProseMirrorNode[];
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: ProseMirrorMark[];
}

/** ProseMirror document JSON (what richtext fields store/default to) */
export type ProseMirrorJSON = ProseMirrorNode;

// =============================================================================
// Branded Types for Special Fields
// =============================================================================

declare const RichTextBrand: unique symbol;
/** RichText field renders as ReactNode but stores as ProseMirrorJSON */
export type RichTextField = ReactNode & { readonly [RichTextBrand]: true };

declare const ImageBrand: unique symbol;
export type ImageField = { src: string; alt?: string } & {
  readonly [ImageBrand]: true;
};

declare const ColorBrand: unique symbol;
export type ColorField = string & { readonly [ColorBrand]: true };

// =============================================================================
// Y.js Field Handler for RichText
// =============================================================================

export const yjsRichTextHandler: YjsFieldHandler<Y.XmlFragment> = {
  init: () => new Y.XmlFragment(),
  isMatch: (value): value is Y.XmlFragment => value instanceof Y.XmlFragment,
};

// =============================================================================
// Field helpers
// =============================================================================

export const field = {
  string: (meta?: TextFieldMeta) =>
    meta ? z.string().register(cms, meta) : z.string(),

  number: (meta?: NumberFieldMeta) =>
    meta ? z.number().register(cms, meta) : z.number(),

  boolean: (meta?: BooleanFieldMeta) =>
    meta ? z.boolean().register(cms, meta) : z.boolean(),

  enum: <T extends string>(
    values: readonly [T, ...T[]],
    meta?: EnumFieldMeta,
  ) => (meta ? z.enum(values).register(cms, meta) : z.enum(values)),

  object: <T extends z.ZodRawShape>(shape: T, meta?: ObjectFieldMeta) =>
    meta ? z.object(shape).register(cms, meta) : z.object(shape),

  array: <T extends z.ZodTypeAny>(item: T, meta?: ArrayFieldMeta) =>
    meta ? z.array(item).register(cms, meta) : z.array(item),

  richtext: (meta?: Omit<RichTextFieldMeta, 'widget' | 'yjs'>) =>
    // Create new schema instance for each field so metadata isn't shared
    // Register on the lazy schema first, then wrap with default
    z
      .lazy(() => proseMirrorNodeSchema)
      .register(cms, {
        ...meta,
        widget: 'richtext',
        yjs: yjsRichTextHandler,
      })
      .default({ type: 'doc' }),

  color: (meta?: Omit<ColorFieldMeta, 'widget'>) =>
    z
      .custom<ColorField>(() => true)
      .register(cms, {
        ...meta,
        widget: 'color',
      }),

  image: (meta?: Omit<ImageFieldMeta, 'widget'>) =>
    z
      .custom<ImageField>(() => true)
      .register(cms, {
        ...meta,
        widget: 'image',
      }),

  date: (meta?: Omit<DateFieldMeta, 'widget'>) =>
    z.string().register(cms, {
      ...meta,
      widget: 'date',
    }),

  datetime: (meta?: Omit<DateFieldMeta, 'widget'>) =>
    z.string().register(cms, {
      ...meta,
      widget: 'datetime',
    }),
};

// =============================================================================
// Slot & Component Definition
// =============================================================================

interface SlotDef {
  label?: string;
  optional?: boolean;
  allowedTypes?: string[];
}

export interface ComponentSchemaInput<
  TType extends string = string,
  TProps extends z.ZodObject<z.ZodRawShape> = z.ZodObject<z.ZodRawShape>,
  TSlots extends Record<string, SlotDef> = Record<string, SlotDef>,
> {
  type: TType;
  props: TProps;
  slots?: TSlots;
  defaultValues?: () => Partial<z.infer<TProps>>;
  /** Icon to display in the document tree */
  treeIcon?: ReactNode;
}

export type InferSlots<TSlots extends Record<string, SlotDef>> = {
  [K in keyof TSlots]: TSlots[K]['optional'] extends true
    ? ReactNode | undefined
    : ReactNode;
};

export function defineComponent<
  TType extends string,
  TProps extends z.ZodObject<z.ZodRawShape>,
  TSlots extends Record<string, SlotDef> = Record<string, never>,
>(input: ComponentSchemaInput<TType, TProps, TSlots>) {
  return input;
}

/** Transform richtext fields (ProseMirrorNode) to ReactNode for component rendering */
type TransformRichText<T> = T extends ProseMirrorNode
  ? ReactNode
  : T extends (infer U)[]
    ? TransformRichText<U>[]
    : T extends object
      ? { [K in keyof T]: TransformRichText<T[K]> }
      : T;

export type PropsOf<T> = T extends {
  props: infer P extends z.ZodType;
  slots?: infer S extends Record<string, SlotDef>;
}
  ? TransformRichText<z.infer<P>> &
      (keyof S extends never ? object : { slots: InferSlots<S> })
  : never;

/**
 * Unwrap Zod wrapper types (ZodDefault, ZodOptional, ZodNullable, ZodEffects, ZodLazy)
 * to get to the innermost schema that might have CMS metadata registered.
 */
export function unwrapZodSchema(schema: z.ZodTypeAny): z.ZodTypeAny {
  // ZodDefault, ZodOptional, ZodNullable all have _def.innerType
  if (
    '_def' in schema &&
    schema._def &&
    typeof schema._def === 'object' &&
    'innerType' in schema._def &&
    schema._def.innerType instanceof z.ZodType
  ) {
    return unwrapZodSchema(schema._def.innerType);
  }

  // ZodEffects (transforms, refinements) has _def.schema
  if (
    '_def' in schema &&
    schema._def &&
    typeof schema._def === 'object' &&
    'schema' in schema._def &&
    schema._def.schema instanceof z.ZodType
  ) {
    return unwrapZodSchema(schema._def.schema);
  }

  // ZodLazy has _def.getter which returns the inner schema
  if (
    '_def' in schema &&
    schema._def &&
    typeof schema._def === 'object' &&
    'getter' in schema._def &&
    typeof schema._def.getter === 'function'
  ) {
    const innerSchema = schema._def.getter();
    if (innerSchema instanceof z.ZodType) {
      return unwrapZodSchema(innerSchema);
    }
  }

  return schema;
}

/**
 * Get CMS field metadata, unwrapping Zod wrappers one level at a time
 * and checking for metadata at each level.
 */
export function getFieldMeta(schema: z.ZodType): CMSFieldMeta | undefined {
  let current: z.ZodTypeAny = schema;
  const visited = new Set<z.ZodTypeAny>();

  while (current && !visited.has(current)) {
    visited.add(current);

    // Try to get metadata at current level
    const meta = cms.get(current);
    if (meta) return meta as CMSFieldMeta;

    // Try to unwrap one level
    const next = unwrapOneLevel(current);
    if (next === current) break; // No more unwrapping possible
    current = next;
  }

  return undefined;
}

/**
 * Unwrap a Zod schema by one level (not recursively).
 */
function unwrapOneLevel(schema: z.ZodTypeAny): z.ZodTypeAny {
  // ZodDefault, ZodOptional, ZodNullable all have _def.innerType
  if (
    '_def' in schema &&
    schema._def &&
    typeof schema._def === 'object' &&
    'innerType' in schema._def &&
    schema._def.innerType instanceof z.ZodType
  ) {
    return schema._def.innerType;
  }

  // ZodEffects (transforms, refinements) has _def.schema
  if (
    '_def' in schema &&
    schema._def &&
    typeof schema._def === 'object' &&
    'schema' in schema._def &&
    schema._def.schema instanceof z.ZodType
  ) {
    return schema._def.schema;
  }

  // ZodLazy has _def.getter which returns the inner schema
  if (
    '_def' in schema &&
    schema._def &&
    typeof schema._def === 'object' &&
    'getter' in schema._def &&
    typeof schema._def.getter === 'function'
  ) {
    const innerSchema = schema._def.getter();
    if (innerSchema instanceof z.ZodType) {
      return innerSchema;
    }
  }

  return schema;
}

export function getFieldWidget(schema: z.ZodType) {
  const meta = getFieldMeta(schema);
  return meta?.widget;
}

export function getFieldYjsHandler(schema: z.ZodType) {
  const meta = getFieldMeta(schema);
  return meta?.yjs;
}

import type * as z from 'zod'

import { nameOnce } from './registry.js'

/** A message without reply. */
export interface EventDefinition<P extends z.ZodType = z.ZodType> {
  readonly kind: 'event'
  readonly description: string
  readonly payload: P
}

/** A message the other side answers with `reply`; it carries an id that the reply repeats. */
export interface RequestDefinition<
  P extends z.ZodType = z.ZodType,
  R extends z.ZodType = z.ZodType,
> {
  readonly kind: 'request'
  readonly description: string
  readonly payload: P
  readonly reply: R
}

export type MessageDefinition = EventDefinition | RequestDefinition

/** The message types one side sends, keyed by type. */
export type Catalog = Readonly<Record<string, MessageDefinition>>

export function event<P extends z.ZodType>(
  description: string,
  payload: P,
): EventDefinition<P> {
  return { kind: 'event', description, payload }
}

export function request<P extends z.ZodType, R extends z.ZodType>(
  description: string,
  payload: P,
  reply: R,
): RequestDefinition<P, R> {
  return { kind: 'request', description, payload, reply }
}

function pascalCase(type: string) {
  return type
    .split('.')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

export function defineMessages<const C extends Catalog>(catalog: C): C {
  for (const [type, definition] of Object.entries(catalog)) {
    nameOnce(definition.payload, `${pascalCase(type)}Payload`)
    if (definition.kind === 'request') {
      nameOnce(definition.reply, `${pascalCase(type)}Reply`)
    }
  }
  return catalog
}

type Combined<P extends readonly Catalog[]> = P extends readonly [
  infer First,
  ...infer Rest extends readonly Catalog[],
]
  ? First & Combined<Rest>
  : unknown

/** Joins the catalogs of one side; a type defined twice throws. */
export function combineCatalogs<const P extends readonly Catalog[]>(
  ...parts: P
): Combined<P> {
  const combined: Record<string, MessageDefinition> = {}
  for (const [type, definition] of parts.flatMap((part) =>
    Object.entries(part),
  )) {
    if (Object.hasOwn(combined, type)) {
      throw new Error(`Message type ${type} is defined twice`)
    }
    combined[type] = definition
  }
  return combined as Combined<P>
}

export type CatalogType<C extends Catalog> = keyof C & string

export type EventType<C extends Catalog> = {
  [T in CatalogType<C>]: C[T] extends EventDefinition ? T : never
}[CatalogType<C>]

export type RequestType<C extends Catalog> = Exclude<
  CatalogType<C>,
  EventType<C>
>

/** A payload as a sender writes it. */
export type PayloadInput<C extends Catalog, T extends CatalogType<C>> = z.input<
  C[T]['payload']
>

/** A payload as a receiver reads it. */
export type PayloadOutput<
  C extends Catalog,
  T extends CatalogType<C>,
> = z.output<C[T]['payload']>

type ReplySchema<C extends Catalog, T extends RequestType<C>> = Extract<
  C[T],
  RequestDefinition
>['reply']

export type ReplyInput<C extends Catalog, T extends RequestType<C>> = z.input<
  ReplySchema<C, T>
>

export type ReplyOutput<C extends Catalog, T extends RequestType<C>> = z.output<
  ReplySchema<C, T>
>

import { isPlainObject } from 'es-toolkit'

import type { NamedResolver } from '#cms/external-data/types.js'
import type { PropsResolverConfig } from '#cms/static/resolve-props.js'
import type { Page } from '#content/page.js'
import type { AdapterContext } from '#schema/resolvers.js'

import { externalFieldsOf } from '#cms/external-data/scope.js'
import { createCachedResolve } from '#cms/static/resolve-external-fields.js'
import { resolveError } from '#schema/resolvers.js'
import { canonicalJson } from '#utils/canonical-json'
import { failureMessage } from '#utils/failure-message.js'

import { isLinkValue } from '../link/helpers.js'
import { isItemReference } from '../reference/helpers.js'

/** How many distinct queries one resolver call reads; the rest of its fields fail. */
export const UNIQUE_QUERIES_MAX = 50

export type Failed = { error: string }

/** One field's read: its query, or null when it reads nothing, keyed by the query's canonical form, with the owner and paths `resolve` shapes. */
interface ListRequest<Q, O> {
  query: Q | null
  key: string
  owner: O
  resolve: readonly string[]
}

export type ReadSettled<Q, I> = (
  queries: readonly Q[],
  context: AdapterContext,
) => Promise<PromiseSettledResult<Page<I>>[]>

interface ListResolverOptions<C, Q, O, R extends ListRequest<Q, O>, I> {
  name: string
  /** Names the field kind in errors, e.g. `collection`. */
  label: string
  isConfig: (config: Record<string, unknown>) => boolean
  /** Admits only configs of declared fields, since anyone can call the resolve action. */
  declared: (config: C) => boolean
  requestOf: (config: C, stored: Record<string, unknown>) => R | Failed
  /** Settles each query on its own, so a failure fails only its fields. */
  read: ReadSettled<Q, I>
  props: Omit<PropsResolverConfig, 'cachedResolve'>
  resolveItems: (
    owner: O,
    items: readonly I[],
    paths: readonly string[],
    config: PropsResolverConfig,
  ) => Promise<unknown[]>
  /** Answers a request with its shaped items; defaults to them with the page's cursor. */
  respond?: (request: R, items: unknown[], page: Page<I>) => unknown
}

async function readPages<Q, I>(
  requests: readonly ({ query: Q | null; key: string } | Failed)[],
  read: ReadSettled<Q, I>,
  context: AdapterContext,
) {
  const byKey = new Map<string, Q>()
  for (const request of requests) {
    if ('query' in request && request.query) {
      byKey.set(request.key, request.query)
    }
  }
  const queries = [...byKey]
    .slice(0, UNIQUE_QUERIES_MAX)
    .toSorted(([a], [b]) => a.localeCompare(b))
  if (queries.length === 0) {
    return new Map<string, PromiseSettledResult<Page<I>>>()
  }
  const settled = await read(
    queries.map(([, query]) => query),
    context,
  ).catch((reason: unknown) =>
    queries.map((): PromiseRejectedResult => ({ status: 'rejected', reason })),
  )
  return new Map(queries.map(([key], index) => [key, settled[index]!]))
}

function pageOf<Q, I>(
  request: { query: Q | null; key: string },
  pages: ReadonlyMap<string, PromiseSettledResult<Page<I>>>,
): Page<I> | Failed {
  if (!request.query) return { items: [], nextCursor: null }
  const settled = pages.get(request.key)
  if (!settled) return { error: 'Too many lists in one request' }
  return settled.status === 'fulfilled'
    ? settled.value
    : { error: failureMessage(settled.reason) }
}

function checkedRequest<C, Q, O, R extends ListRequest<Q, O>, I>(
  input: unknown,
  options: ListResolverOptions<C, Q, O, R, I>,
): R | Failed {
  const { value, config } = isPlainObject(input) ? input : {}
  if (!isPlainObject(config) || !options.isConfig(config)) {
    return { error: `Not a ${options.label} field input` }
  }
  const checked = config as C
  if (!options.declared(checked)) {
    return { error: `The app declares no such ${options.label} field` }
  }
  return options.requestOf(checked, isPlainObject(value) ? value : {})
}

/** Shapes the `paths` of the items an owner's query read like component props, once per query and paths in a batch. */
function propsShaper<O, I>(
  props: Omit<PropsResolverConfig, 'cachedResolve'>,
  resolveItems: ListResolverOptions<
    unknown,
    unknown,
    O,
    never,
    I
  >['resolveItems'],
) {
  const cachedResolve = createCachedResolve(props.resolve)
  const shaped = new Map<string, Promise<unknown[]>>()
  return (
    key: string,
    owner: O,
    items: readonly I[],
    paths: readonly string[],
  ): Promise<unknown[]> => {
    if (paths.length === 0) return Promise.resolve([...items])
    const cacheKey = JSON.stringify([key, paths])
    const pending =
      shaped.get(cacheKey) ??
      resolveItems(owner, items, paths, { ...props, cachedResolve })
    shaped.set(cacheKey, pending)
    return pending
  }
}

/** A resolver for list fields that reads each distinct query once per batch. */
export function createListResolver<C, Q, O, R extends ListRequest<Q, O>, I>(
  options: ListResolverOptions<C, Q, O, R, I>,
): NamedResolver {
  return {
    name: options.name,
    adapter: async (inputs, context) => {
      const requests = inputs.map((input) => checkedRequest(input, options))
      const pages = await readPages(requests, options.read, context)
      const shape = propsShaper(options.props, options.resolveItems)
      return Promise.all(
        requests.map(async (request) => {
          if ('error' in request) return resolveError(request.error)
          const page = pageOf(request, pages)
          if ('error' in page) return resolveError(page.error)
          const items = await shape(
            request.key,
            request.owner,
            page.items,
            request.resolve,
          )
          return options.respond
            ? options.respond(request, items, page)
            : { items, nextCursor: page.nextCursor }
        }),
      )
    },
  }
}

/** A `declared` check for the fields of `resolver` in these schemas. */
export function declaredIn(schemas: Iterable<object>, resolver: string) {
  const configs = new Set(
    [...schemas].flatMap((schema) =>
      externalFieldsOf(schema as never)
        .filter((descriptor) => descriptor.resolver === resolver)
        .map(({ resolverConfig }) => canonicalJson(resolverConfig)),
    ),
  )
  return (config: object) => configs.has(canonicalJson(config))
}

function filterValue(value: unknown) {
  if (Array.isArray(value)) {
    const ids = [
      ...new Set(
        value.flatMap((item) => (isItemReference(item) ? [item.id] : [])),
      ),
    ]
    return ids.length > 0 ? ids : undefined
  }
  return value === true || typeof value === 'string' ? value : undefined
}

/** The conditions of the stored editable filters `keys`; picked items of a tree reference in `trees` include their subtrees unless `within` turns that off. */
export function editableConditions(
  keys: readonly string[],
  trees: readonly string[],
  stored: Record<string, unknown>,
) {
  const values = isPlainObject(stored['where']) ? stored['where'] : {}
  const within = isPlainObject(stored['within']) ? stored['within'] : {}
  const treeKeys = new Set(trees)
  const where: Record<string, unknown> = {}
  for (const key of keys) {
    const value = filterValue(values[key])
    if (value === undefined) continue
    if (!Array.isArray(value)) where[key] = value
    else if (treeKeys.has(key) && within[key] !== false) {
      where[key] = { within: value }
    } else where[key] = { in: value }
  }
  return where
}

/** The order, direction and page size a stored value picks among what the field lets editors change. */
export function editableOrder(
  config: {
    orderBy: string | null
    direction: 'asc' | 'desc'
    first: number
    editable: { direction: boolean; firstMax: number | null }
  },
  orders: readonly string[],
  stored: Record<string, unknown>,
) {
  const { direction, first } = stored
  const max = config.editable.firstMax
  return {
    orderBy:
      orders.find((key) => key === stored['orderBy']) ??
      config.orderBy ??
      undefined,
    direction:
      config.editable.direction && (direction === 'asc' || direction === 'desc')
        ? direction
        : config.direction,
    first:
      max !== null && Number.isInteger(first)
        ? Math.min(Math.max(first as number, 1), max)
        : config.first,
  }
}

export const linkedId = (value: unknown) =>
  isLinkValue(value) ? value.id : undefined

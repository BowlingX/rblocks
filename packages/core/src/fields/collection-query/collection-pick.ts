import * as z from 'zod'

import type {
  CollectionFieldKey,
  ExpandedItem,
  ExpandPath,
  ItemResolvePath,
} from '#content/collections/types.js'
import type { CollectionSchema } from '#schema/collection.js'
import type { ZodExternalField } from '#schema/type-utils.js'

import type { ItemReferenceValue } from '../reference/types.js'
import type { CollectionQueryData } from './types.js'

import { reference } from '../reference/reference.js'
import {
  collectionField,
  type CollectionReadOptions,
  countProblem,
  readConfig,
} from './config.js'

const PICK_MAX = 50

export interface CollectionPickOptions<
  F extends string,
  E extends string,
  R extends string,
> extends CollectionReadOptions<F, E, R> {
  /** How many items editors may pick, at most 50. Defaults to 12. */
  max?: number
}

/**
 * Items of a collection that editors pick for a component, for example
 * featured posts, in the order they picked them. The component receives the
 * live ones, read and expanded in one request, with `resolve` fields shaped
 * like props.
 */
export function collectionPick<
  C extends CollectionSchema,
  const F extends CollectionFieldKey<C> = CollectionFieldKey<C>,
  const E extends ExpandPath<C, F> = never,
  const R extends ItemResolvePath<C, ExpandedItem<C, F, E>> = never,
>(collection: C, options: CollectionPickOptions<F, E, R> = {}) {
  const problems: string[] = []
  const max = options.max ?? 12
  countProblem(problems, 'max', max, PICK_MAX)
  const stored = z
    .object({
      items: reference(collection, {
        label: 'Items',
        multiple: true,
        maxItems: max,
      }),
    })
    .default({ items: [] })
  return collectionField(
    collection,
    stored,
    { kind: 'pick', ...readConfig(collection, options, problems), max },
    options,
    problems,
  ) as unknown as z.ZodType<{ items: ItemReferenceValue<C['name']>[] }> &
    ZodExternalField<CollectionQueryData<C, F, E, R>>
}

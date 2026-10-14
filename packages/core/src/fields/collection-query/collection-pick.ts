import * as z from 'zod'

import type { ExpandInput } from '#content/collections/expand.js'
import type {
  CollectionFieldKey,
  ExpandedItem,
  ExpandEntry,
  ItemResolvePath,
} from '#content/collections/types.js'
import type { CollectionSchema } from '#schema/collection.js'
import type { ZodExternalField } from '#schema/type-utils.js'

import type { ItemReferenceValue } from '../reference/types.js'
import type { CollectionQueryData } from './types.js'

import { coreLabel, countProblem, labelled } from '../list-field/labels.js'
import { reference } from '../reference/reference.js'
import {
  collectionField,
  type CollectionReadOptions,
  readConfig,
} from './config.js'

const PICK_MAX = 50

export interface CollectionPickOptions<
  F extends string,
  E extends ExpandInput,
  R extends string,
> extends CollectionReadOptions<F, E, R> {
  /** At most 50. Defaults to 12. */
  max?: number
}

/** Collection items editors pick in order, e.g. featured posts; the component receives the live ones. */
export function collectionPick<
  C extends CollectionSchema,
  const F extends CollectionFieldKey<C> = CollectionFieldKey<C>,
  const E extends ExpandEntry<C, F> = never,
  const R extends ItemResolvePath<C, ExpandedItem<C, F, E>> = never,
>(collection: C, options: CollectionPickOptions<F, E, R> = {}) {
  const problems: string[] = []
  const max = options.max ?? 12
  countProblem(problems, 'max', max, PICK_MAX)
  const stored = z
    .object({
      items: labelled(coreLabel('items'), (meta) =>
        reference(collection, { ...meta, multiple: true, maxItems: max }),
      ),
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

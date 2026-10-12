import type { CollectionSchema } from '#schema/collection.js'

import { collectionDeleteRules } from '#fields/reference/targets.js'

import { collectionFields } from './collection-fields.js'

/** The fields that lose their reference when an item of `target` is deleted, as `Collection › Field` labels. */
export function removedReferenceLabels(
  collections: readonly CollectionSchema[],
  target: CollectionSchema,
) {
  return collections.flatMap((collection) => {
    const labels = new Map(
      collectionFields(collection).map(({ key, label }) => [key, label]),
    )
    return collectionDeleteRules(collection)
      .filter((rule) => rule.target === target.name)
      .map(
        ({ field }) =>
          `${collection.label ?? collection.name} › ${labels.get(field) ?? field}`,
      )
  })
}

/** Whether deleting an item of a tree takes the items below it along; a parent field that removes its reference makes them roots instead. */
export function deletesSubtrees(collection: CollectionSchema) {
  return (
    collection.parentField !== undefined &&
    !collectionDeleteRules(collection).some(
      (rule) => rule.field === collection.parentField,
    )
  )
}

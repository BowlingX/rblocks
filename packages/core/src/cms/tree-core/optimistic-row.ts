import type { OptimisticRowFields } from './types.js'

/** The fields every tree row carries, whatever the tree calls its leaves. */
export function treeRowBase(fields: OptimisticRowFields) {
  return {
    rowId: fields.rowId,
    parentId: fields.parentId,
    slug: fields.slug,
    orderIndex: fields.orderIndex,
    sortPath: fields.sortPath,
    name: fields.name,
    icon: fields.icon ?? null,
  }
}

/** Slug path of the parent a row's own slug is appended to; empty at the root. */
export const parentSlugPath = ({
  slug,
  slugPath,
}: {
  slug: string | null
  slugPath: string | null
}) =>
  slug !== null && slugPath
    ? slugPath.slice(0, slugPath.length - slug.length)
    : ''

export const moveVariables = (
  nodeId: string,
  newParentId: string | null,
  newOrderIndex: string,
) => ({ nodeId, newParentId, newOrderIndex })

export const reorderVariables = (nodeId: string, newOrderIndex: string) => ({
  nodeId,
  newOrderIndex,
})

export const deleteVariables = (nodeId: string) => ({ nodeId })

export const renameVariables = (nodeId: string, name: string) => ({
  rowId: nodeId,
  name,
})

/** The folder or leaf row a tree shows until the server answers; `leaf` carries the leaf typename and its own fields. */
export function optimisticTreeRow<
  const TFolder extends string,
  const TLeaf extends object,
>(fields: OptimisticRowFields, folderTypename: TFolder, leaf: TLeaf) {
  const row = {
    ...treeRowBase(fields),
    slugPath: fields.slugPath ?? fields.slug,
  }
  return fields.nodeType === 'folder'
    ? { __typename: folderTypename, ...row, nodeType: 'folder' as const }
    : { ...row, ...leaf }
}

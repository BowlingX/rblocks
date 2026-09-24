import { isHomepage } from '#cms/document-tree'

export type NestingPolicy = (
  childNodeType: string,
  parentNodeType: string,
) => boolean

interface NestingNode {
  nodeType: string
  slug: string | null
  parentId: string | null
}

export const folderOnlyNesting: NestingPolicy = (
  _childNodeType,
  parentNodeType,
) => parentNodeType === 'folder' || parentNodeType === 'root'

export const documentNesting: NestingPolicy = (
  childNodeType,
  parentNodeType,
) => {
  if (parentNodeType === 'homepage') return false
  if (childNodeType === 'homepage') return parentNodeType === 'root'
  return (
    childNodeType !== 'folder' ||
    parentNodeType === 'folder' ||
    parentNodeType === 'root'
  )
}

/** The type a page-tree node nests as: the homepage stays at the root and takes no children. */
export const documentNestingType = (node: NestingNode) =>
  isHomepage(node) ? 'homepage' : node.nodeType

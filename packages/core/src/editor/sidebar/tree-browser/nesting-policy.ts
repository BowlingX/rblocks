export type NestingPolicy = (
  childNodeType: string,
  parentNodeType: string,
) => boolean

export const folderOnlyNesting: NestingPolicy = (
  _childNodeType,
  parentNodeType,
) => parentNodeType === 'folder' || parentNodeType === 'root'

export const documentNesting: NestingPolicy = (childNodeType, parentNodeType) =>
  childNodeType !== 'folder' ||
  parentNodeType === 'folder' ||
  parentNodeType === 'root'

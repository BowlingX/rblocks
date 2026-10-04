import { File, Folder } from 'lucide-react'
import * as Y from 'yjs'

import {
  NODE_TYPE_SLOT,
  type NodeData,
  type PageDocument,
  createPageDocument,
} from '#cms'
import { defineComponent, field } from '#schema'
import {
  type PageDocumentTreeNode,
  createPageDocumentDataSource,
} from '#ui/tree/adapters'

import type { TreeDataSource } from './tree-data-source.js'

const folderSchema = defineComponent({
  type: 'folder',
  props: field.object({
    name: field.string({ label: 'Name' }),
  }),
})

const fileSchema = defineComponent({
  type: 'file',
  props: field.object({
    name: field.string({ label: 'Name' }),
    extension: field.string({ label: 'Extension' }),
  }),
})

export const storyRegistry = {
  folder: folderSchema,
  file: fileSchema,
} as const

export type StoryRegistry = typeof storyRegistry

export interface FileTreeResult {
  doc: PageDocument<StoryRegistry>
  dataSource: TreeDataSource<PageDocumentTreeNode>
}

const SRC_FOLDERS = {
  components: ['Button.tsx', 'Input.tsx', 'Modal.tsx'],
  utils: ['helpers.ts', 'constants.ts'],
  hooks: ['useAuth.ts', 'useTheme.ts'],
}

/**
 * Create a mock document with a hierarchical file structure.
 */
export function createFileTreeDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })

  const addFiles = (parentId: string, files: string[]) => {
    for (const file of files) {
      const [name, extension] = file.split('.') as [string, string]
      doc.addNode(parentId, 'file', { name, extension })
    }
  }

  ydoc.transact(() => {
    const srcId = doc.addNode('root', 'folder', { name: 'src' })
    for (const [folder, files] of Object.entries(SRC_FOLDERS)) {
      addFiles(doc.addNode(srcId, 'folder', { name: folder }), files)
    }
    addFiles(srcId, ['index.ts', 'App.tsx'])
    addFiles('root', ['package.json', 'README.md', 'tsconfig.json'])
  })

  return doc
}

/**
 * Create a file tree with both doc and dataSource for stories.
 */
export function createFileTree() {
  const doc = createFileTreeDoc()
  const dataSource = createPageDocumentDataSource(doc)
  return { doc, dataSource }
}

export interface LargeTreeResult {
  doc: PageDocument<StoryRegistry>
  dataSource: TreeDataSource<PageDocumentTreeNode>
  deepNodeId: string
  deepNodeAncestors: string[]
}

type StoryDoc = PageDocument<StoryRegistry>

const EXTENSIONS = ['ts', 'tsx', 'js', 'jsx', 'json', 'md'] as const

function addTopFolders(doc: StoryDoc) {
  for (let i = 0; i < 50; i++) {
    const folderId = doc.addNode('root', 'folder', {
      name: `Top Folder ${i + 1}`,
    })
    for (let j = 0; j < 3; j++) {
      doc.addNode(folderId, 'file', { name: `File ${i}-${j}`, extension: 'ts' })
    }
  }
}

function addFillerNodes(doc: StoryDoc, folderIds: string[], count: number) {
  for (let i = 0; i < count; i++) {
    const parentId = folderIds[i % folderIds.length]!
    if (i % 5 === 0) {
      folderIds.push(doc.addNode(parentId, 'folder', { name: `Folder ${i}` }))
    } else {
      doc.addNode(parentId, 'file', {
        name: `File ${i}`,
        extension: EXTENSIONS[i % EXTENSIONS.length]!,
      })
    }
  }
}

/**
 * Create a large tree for virtualization testing.
 */
export function createLargeTreeDoc(nodeCount: number) {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })

  let deepNodeId = ''
  const deepNodeAncestors: string[] = []

  ydoc.transact(() => {
    addTopFolders(doc)

    const targetParentId = doc.addNode('root', 'folder', {
      name: 'Target Parent Folder',
    })
    deepNodeAncestors.push(targetParentId)

    deepNodeId = doc.addNode(targetParentId, 'file', {
      name: 'TARGET FILE - Should scroll here',
      extension: 'tsx',
    })

    addFillerNodes(doc, ['root', targetParentId], nodeCount - 203)
  })

  const dataSource = createPageDocumentDataSource(doc)

  return { doc, dataSource, deepNodeId, deepNodeAncestors }
}

const childNamed = (doc: StoryDoc, parentId: string, name: string) =>
  doc
    .getChildren(parentId)
    .find((id) => doc.getNode(id)?.props?.['name'] === name)

/**
 * Find a deeply nested node ID (first file inside components folder).
 * Returns null if not found.
 */
export function findHiddenNodeId(doc: StoryDoc) {
  const srcId = childNamed(doc, 'root', 'src')
  const componentsId = srcId && childNamed(doc, srcId, 'components')
  return (componentsId && doc.getChildren(componentsId)[0]) ?? null
}

/**
 * Get label from raw NodeData (for direct PageDocument usage).
 */
export function getNodeLabel(node: NodeData) {
  if (node.type === NODE_TYPE_SLOT) return ''
  const { name, extension } = { ...node.props } as {
    name?: string
    extension?: string
  }
  return extension ? `${name}.${extension}` : name || node.type
}

/**
 * Get label from PageDocumentTreeNode (for use with dataSource).
 */
export function getNodeLabelFromTreeNode(node: PageDocumentTreeNode) {
  return getNodeLabel(node.data)
}

/**
 * Get icon from raw NodeData.
 */
export function getNodeIcon(node: NodeData) {
  if (node.type === 'folder') {
    return <Folder />
  }
  return <File />
}

/**
 * Get icon from PageDocumentTreeNode (for use with dataSource).
 */
export function getNodeIconFromTreeNode(node: PageDocumentTreeNode) {
  return getNodeIcon(node.data)
}

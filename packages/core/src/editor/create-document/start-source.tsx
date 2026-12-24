import type { ReactNode } from 'react'

import { File, FilePlus, LayoutTemplate } from 'lucide-react'

import type { DocumentTypeRegistry } from '#schema'
import type { TreeDataSource, TreeNode } from '#ui/tree'

import { getTemplateNodeIcon, type TemplateTreeNode } from '#cms/template-tree'

/** What a new document starts from: a blank type, or a template by its document id. */
export type DocumentStart = { type: string } | { templateId: string }

export interface StartNode extends TreeNode {
  label: string
  icon: ReactNode
  /** Null for the groups and folders that only hold choices. */
  start: DocumentStart | null
}

const BLANK_ID = 'start:blank'
const TEMPLATES_ID = 'start:templates'
export const START_GROUP_IDS = [BLANK_ID, TEMPLATES_ID]

export const typeStartId = (type: string) => `type:${type}`

interface StartSourceInput {
  types: DocumentTypeRegistry
  /** Null for a site without templates. */
  templates: TreeDataSource<TemplateTreeNode> | null
  getTemplateLabel: (node: TemplateTreeNode) => string
  labels: { blank: string; templates: string }
}

function groupNode(id: string, label: string, icon: ReactNode): StartNode {
  return { id, parentId: null, hasChildren: true, label, icon, start: null }
}

function typeNodes({ types, templates }: StartSourceInput) {
  return Object.values(types).map(
    ({ type, displayLabel, treeIcon }): StartNode => ({
      id: typeStartId(type),
      parentId: templates ? BLANK_ID : null,
      hasChildren: false,
      label: displayLabel ?? type,
      icon: treeIcon ?? <File />,
      start: { type },
    }),
  )
}

function templateNode(node: TemplateTreeNode, label: string): StartNode {
  const { id, parentId, hasChildren, nodeType, documentId } = node
  const isTemplate = nodeType === 'template' && documentId !== null
  return {
    id,
    parentId: parentId ?? TEMPLATES_ID,
    hasChildren,
    label,
    icon: getTemplateNodeIcon(node),
    start: isTemplate ? { templateId: documentId } : null,
  }
}

/** The blank types; with templates, both under a group of their own. */
export function createStartSource(
  input: StartSourceInput,
): TreeDataSource<StartNode> {
  const { templates, getTemplateLabel, labels } = input
  const types = typeNodes(input)
  const typeIds = types.map(({ id }) => id)
  const groups = [
    groupNode(BLANK_ID, labels.blank, <FilePlus />),
    groupNode(TEMPLATES_ID, labels.templates, <LayoutTemplate />),
  ]
  const own = new Map(
    [...types, ...(templates ? groups : [])].map((node) => [node.id, node]),
  )
  const childIds = new Map([
    ['root', templates ? START_GROUP_IDS : typeIds],
    [BLANK_ID, typeIds],
  ])
  const getNode = (id: string) => {
    const template = templates?.getNode(id)
    return template
      ? templateNode(template, getTemplateLabel(template))
      : (own.get(id) ?? null)
  }
  return {
    getNode,
    getParent: (id) => getNode(id)?.parentId ?? null,
    getChildren: (id) =>
      childIds.get(id) ??
      templates?.getChildren(id === TEMPLATES_ID ? 'root' : id) ??
      [],
  }
}

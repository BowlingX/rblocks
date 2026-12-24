'use client'

import { useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { DocumentTypeRegistry } from '#schema'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { templateTreeDescriptor } from '#cms/template-tree'
import { useTreeData } from '#cms/tree-core'
import { useTreeNodeLabel } from '#editor/sidebar/tree-browser/use-tree-node-label.js'

import type { DocumentStartValue } from './document-start-context.js'

import { messages } from './create-document.lang.js'
import {
  createStartSource,
  type StartNode,
  typeStartId,
} from './start-source.js'

const NO_TYPES: DocumentTypeRegistry = {}

const getNodeLabel = (node: StartNode) => node.label

function useTemplateSource(skip: boolean) {
  const { dataSource, allNodes, loading } = useTreeData(
    templateTreeDescriptor,
    'cache-first',
    skip,
  )
  const hasTemplates = allNodes.some((node) => node.nodeType === 'template')
  return { templates: hasTemplates ? dataSource : null, loading }
}

/** The choices for a new document; null for a site without document types, which has nothing to choose. */
export function useDocumentStartValue(skip: boolean) {
  const intl = useIntl()
  const { documentTypeRegistry: types = NO_TYPES } = useWorkspaceConfig()
  const { templates, loading } = useTemplateSource(skip)
  const getTemplateLabel = useTreeNodeLabel()
  const value = useMemo<DocumentStartValue | null>(() => {
    const [first] = Object.values(types)
    if (skip || !first) return null
    const source = createStartSource({
      types,
      templates,
      getTemplateLabel,
      labels: {
        blank: intl.formatMessage(messages.blank),
        templates: intl.formatMessage(messages.templates),
      },
    })
    return {
      source,
      getNodeLabel,
      searchable: templates !== null,
      initial: typeStartId(first.type),
      startOf: (id) => source.getNode(id)?.start ?? null,
    }
  }, [skip, types, templates, getTemplateLabel, intl])
  return { value, loading }
}

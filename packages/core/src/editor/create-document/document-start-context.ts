'use client'

import {
  createTreeSelectSource,
  type TreeSelectSource,
} from '#ui/form/tree-select'

import type { StartNode } from './start-source.js'

export interface DocumentStartValue extends TreeSelectSource<StartNode> {
  /** Whether there is more to choose from than a few types. */
  searchable: boolean
  /** Id of the choice a new form begins with. */
  initial: string
}

export const { Provider: DocumentStartProvider, useSource: useDocumentStarts } =
  createTreeSelectSource<StartNode, DocumentStartValue>('documentStart')

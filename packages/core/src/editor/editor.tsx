'use client'

import type { ReactNode } from 'react'

import { useIntl } from 'react-intl'

import {
  type ComponentRegistry,
  type ExternalDataStore,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { EditorCanvasProvider } from '#editor/canvas'
import { EditorLayout } from '#ui/layout/editor-layout'
import { ResizableSidebar } from '#ui/layout/resizable-sidebar'

import { DocumentBreadcrumb } from './document-breadcrumb.js'
import {
  DocumentNavigation,
  useDocumentNavigation,
} from './document-navigation.js'
import { EditorCanvasArea } from './editor-canvas-area.js'
import { messages } from './editor.lang.js'
import { AddComponentPopover } from './sidebar/add-component-popover/index.js'
import { ComponentPropsForm } from './sidebar/component-props-form/index.js'
import { StructureTree } from './sidebar/structure-tree/index.js'
import { UndoManagerProvider } from './undo-context.js'

export interface EditorProps {
  registry: ComponentRegistry<SchemaRegistry>
  doc: PageDocument<SchemaRegistry>
  externalDataStore?: ExternalDataStore<SchemaRegistry>
  layerActions?: ReactNode
}

export function Editor({
  registry,
  doc,
  externalDataStore,
  layerActions,
}: EditorProps) {
  return (
    <DocumentNavigation
      doc={doc}
      registry={registry}
      externalDataStore={externalDataStore}
    >
      <EditorInner layerActions={layerActions} />
    </DocumentNavigation>
  )
}

function EditorInner({ layerActions }: Pick<EditorProps, 'layerActions'>) {
  const intl = useIntl()
  const { currentDoc, registry, externalDataStore } = useDocumentNavigation()!

  return (
    <UndoManagerProvider undoManager={currentDoc.undoManager}>
      <EditorCanvasProvider>
        <EditorLayout.Root>
          <ResizableSidebar
            title={intl.formatMessage(messages.layers)}
            position="left"
            header={intl.formatMessage(messages.layers)}
            headerSuffix={<AddComponentPopover registry={registry} />}
          >
            {layerActions}
            <StructureTree doc={currentDoc} iframeId="page-1" />
          </ResizableSidebar>
          <EditorLayout.Main>
            <DocumentBreadcrumb />
            <EditorCanvasArea />
          </EditorLayout.Main>
          <ResizableSidebar
            title={intl.formatMessage(messages.inspector)}
            position="right"
            header={intl.formatMessage(messages.inspector)}
          >
            <ComponentPropsForm
              doc={currentDoc}
              registry={registry}
              externalDataStore={externalDataStore}
            />
          </ResizableSidebar>
        </EditorLayout.Root>
      </EditorCanvasProvider>
    </UndoManagerProvider>
  )
}

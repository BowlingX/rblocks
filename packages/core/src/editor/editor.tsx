'use client'

import type { ReactNode } from 'react'

import { useIntl } from 'react-intl'

import {
  type ComponentRegistry,
  type ExternalDataStore,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { CanvasFloatingBar, EditorCanvasProvider } from '#editor/canvas'
import { type Insets } from '#ui/canvas'
import { EditorLayout } from '#ui/layout/editor-layout'
import { ResizableSidebar } from '#ui/layout/resizable-sidebar'

import { DocumentBreadcrumb } from './document-breadcrumb.js'
import {
  DocumentNavigation,
  useDocumentNavigation,
} from './document-navigation.js'
import { EditorCanvasArea } from './editor-canvas-area.js'
import { useEditorInstanceId } from './editor-instance-context.js'
import { messages } from './editor.lang.js'
import { AddComponentPopover } from './sidebar/add-component-popover/index.js'
import { ComponentPropsForm } from './sidebar/component-props-form/index.js'
import { StructureTree } from './sidebar/structure-tree/index.js'

export interface EditorProps {
  registry: ComponentRegistry<SchemaRegistry>
  doc: PageDocument<SchemaRegistry>
  externalDataStore?: ExternalDataStore<SchemaRegistry>
  layerActions?: ReactNode
  /**
   * Chrome floating over the canvas that centering, fit and reveal should
   * avoid. Defaults to measuring `[data-blocks-topbar]` and the sidebars.
   */
  viewportPadding?: Insets | (() => Insets)
  /** `'fit'` zooms the initial view so all canvas pages are visible. */
  initialView?: 'fit'
}

export function Editor({
  registry,
  doc,
  externalDataStore,
  layerActions,
  viewportPadding,
  initialView,
}: EditorProps) {
  return (
    <DocumentNavigation
      doc={doc}
      registry={registry}
      externalDataStore={externalDataStore}
    >
      <EditorCanvasProvider>
        <EditorInner
          layerActions={layerActions}
          viewportPadding={viewportPadding}
          initialView={initialView}
        />
      </EditorCanvasProvider>
    </DocumentNavigation>
  )
}

function EditorInner({
  layerActions,
  viewportPadding,
  initialView,
}: Pick<EditorProps, 'layerActions' | 'viewportPadding' | 'initialView'>) {
  const intl = useIntl()
  const { currentDoc, registry, externalDataStore } = useDocumentNavigation()!
  const instanceId = useEditorInstanceId()

  return (
    <EditorLayout.Root instanceId={instanceId ?? undefined}>
      <ResizableSidebar
        title={intl.formatMessage(messages.layers)}
        position="left"
        header={intl.formatMessage(messages.layers)}
        headerSuffix={<AddComponentPopover registry={registry} />}
      >
        {layerActions}
        <StructureTree doc={currentDoc} />
      </ResizableSidebar>
      <EditorLayout.Main>
        <DocumentBreadcrumb />
        <EditorCanvasArea
          viewportPadding={viewportPadding}
          initialView={initialView}
        />
        <CanvasFloatingBar />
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
  )
}

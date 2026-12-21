'use client'

import type { ReactNode } from 'react'

import { useIntl } from 'react-intl'

import type { ViewportPresetId } from '#viewport'

import {
  type ComponentRegistry,
  type ExternalDataStore,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { CanvasFloatingBar, EditorCanvasProvider } from '#editor/canvas'
import { type InitialView, type Insets } from '#ui/canvas'
import { EditorLayout } from '#ui/layout/editor-layout'
import {
  ResizableSidebar,
  type SidebarSizing,
} from '#ui/layout/resizable-sidebar'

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
  /** `'fit'` shows all canvas pages; `'fit-width'` (the default) fits the primary page's width. */
  initialView?: InitialView
  /** Opens the preview for the given canvas frame viewport. */
  onPlay?: (presetId: ViewportPresetId) => void
  /** Ignores canvas keyboard shortcuts, e.g. while an overlay covers the canvas. */
  suspendKeyBindings?: boolean
  /** Shown on the canvas of an empty page instead of the hint to add a component. */
  emptyPlaceholder?: ReactNode
  /** Called once the canvas shows the page instead of its skeleton. */
  onReady?: () => void
  /** Controls the size of the sidebars; each keeps its own state without it. */
  sidebars?: { left?: SidebarSizing; right?: SidebarSizing }
  /** Non-visual extensions mounted inside the editor's contexts, e.g. in-browser agent tools. */
  children?: ReactNode
}

export function Editor({
  registry,
  doc,
  externalDataStore,
  layerActions,
  viewportPadding,
  initialView,
  onPlay,
  suspendKeyBindings,
  emptyPlaceholder,
  onReady,
  sidebars,
  children,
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
          onPlay={onPlay}
          suspendKeyBindings={suspendKeyBindings}
          emptyPlaceholder={emptyPlaceholder}
          onReady={onReady}
          sidebars={sidebars}
        />
        {children}
      </EditorCanvasProvider>
    </DocumentNavigation>
  )
}

function EditorInner({
  layerActions,
  viewportPadding,
  initialView,
  onPlay,
  suspendKeyBindings,
  emptyPlaceholder,
  onReady,
  sidebars,
}: Pick<
  EditorProps,
  | 'layerActions'
  | 'viewportPadding'
  | 'initialView'
  | 'onPlay'
  | 'suspendKeyBindings'
  | 'emptyPlaceholder'
  | 'onReady'
  | 'sidebars'
>) {
  const intl = useIntl()
  const { currentDoc, registry, externalDataStore } = useDocumentNavigation()!
  const instanceId = useEditorInstanceId()

  return (
    <EditorLayout.Root instanceId={instanceId ?? undefined}>
      <ResizableSidebar
        {...sidebars?.left}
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
          onPlay={onPlay}
          suspendKeyBindings={suspendKeyBindings}
          emptyPlaceholder={emptyPlaceholder}
          onReady={onReady}
        />
        <CanvasFloatingBar />
      </EditorLayout.Main>
      <ResizableSidebar
        {...sidebars?.right}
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

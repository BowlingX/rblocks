import type { EditContext } from '#tools/edit-core.js'
import type { ToolServer } from '#tools/guard.js'

import { previewShellHtml } from '#app-shell/shell-html.js'

import type { McpAppOptions } from './app-options.js'

import { registerPreviewComponentTool } from './preview-component.js'
import { registerPreviewResource } from './preview-resource.js'
import { registerReadSnapshotTool } from './read-snapshot.js'
import { registerRenderDocumentTool } from './render-document.js'

export interface PreviewShell {
  html: string
  appOrigin: string
  editorUrl: string
}

/** Built once per server factory: the shell is the same for every session. */
export function preparePreviewShell(app: McpAppOptions): PreviewShell {
  const appOrigin = new URL(app.url).origin
  return {
    html: previewShellHtml({ appUrl: app.url, appOrigin }),
    appOrigin,
    editorUrl: app.editorUrl,
  }
}

export interface RenderDeps extends EditContext {
  preview: PreviewShell
}

export function registerRenderTools(server: ToolServer, deps: RenderDeps) {
  registerPreviewResource(server, deps.preview.html, deps.preview.appOrigin)
  registerRenderDocumentTool(server, {
    gql: deps.gql,
    editorUrl: deps.preview.editorUrl,
  })
  registerPreviewComponentTool(server, deps)
  registerReadSnapshotTool(server, deps)
}

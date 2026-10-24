import type { ToolServer } from '#tools/guard.js'

import { previewShellHtml } from '#app-shell/shell-html.js'

import type { McpAppOptions } from './app-options.js'
import type { CaptureOwner } from './capture-store.js'
import type { SnapshotDeps } from './component-snapshot.js'

import { registerPreviewComponentTool } from './preview-component.js'
import { registerPreviewNonceTool } from './preview-nonce.js'
import { registerPreviewResource } from './preview-resource.js'
import { type ReadListsDeps, registerReadListsTool } from './read-lists.js'
import { registerReadScreenshotTool } from './read-screenshot.js'
import { registerReadSnapshotTool } from './read-snapshot.js'
import { registerRefreshTargetTool } from './refresh-target.js'
import { registerRenderDocumentTool } from './render-document.js'
import { registerScreenshotPreviewTool } from './screenshot-preview.js'
import { registerSubmitScreenshotTool } from './submit-screenshot.js'

export interface PreviewApp {
  app: McpAppOptions
  shellHtml: string
  appOrigin: string
}

/** Built once per server factory: the shell is the same for every session. */
export function preparePreviewApp(app: McpAppOptions): PreviewApp {
  const appOrigin = new URL(app.url).origin
  return {
    app,
    shellHtml: previewShellHtml({
      appUrl: app.url,
      appOrigin,
      ...(app.watchdogMs === undefined ? {} : { watchdogMs: app.watchdogMs }),
    }),
    appOrigin,
  }
}

interface RenderDeps extends SnapshotDeps, ReadListsDeps {
  preview: PreviewApp
  captureOwner: CaptureOwner
}

export function registerRenderTools(server: ToolServer, deps: RenderDeps) {
  const { app, shellHtml, appOrigin } = deps.preview
  registerPreviewResource(server, shellHtml, appOrigin)
  const renderDeps = { gql: deps.gql, editorUrl: app.editorUrl }
  registerRenderDocumentTool(server, renderDeps)
  registerRefreshTargetTool(server, renderDeps)
  registerPreviewComponentTool(server, deps, app.editorUrl)
  registerReadSnapshotTool(server, deps)
  registerReadListsTool(server, deps)
  registerPreviewNonceTool(server, app.secret, appOrigin, app.verifyPath)
  registerScreenshotPreviewTool(server, { ...deps, ...renderDeps })
  registerSubmitScreenshotTool(server, deps.captureOwner)
  registerReadScreenshotTool(server, deps.captureOwner)
}

'use client'

import { PageRenderer, type PageRendererProps, type SchemaRegistry } from '#cms'

import { useRegisterEditorApi } from './canvas-controls/use-register-editor-api.js'
import { useRegisterRenderError } from './canvas-controls/use-register-render-error.js'
import { editorRichTextActivation } from './richtext/editor-richtext-activation.js'

export type EditorPageRendererProps<TRegistry extends SchemaRegistry> = Omit<
  PageRendererProps<TRegistry>,
  | 'editorMode'
  | 'registerEditorApi'
  | 'registerRenderError'
  | 'richTextActivation'
>

/**
 * `PageRenderer` on the editor canvas: editor mode, components exposing their
 * editor api and render errors to the editor store, and rich-text fields
 * edited in place.
 */
export function EditorPageRenderer<TRegistry extends SchemaRegistry>(
  props: EditorPageRendererProps<TRegistry>,
) {
  const registerEditorApi = useRegisterEditorApi()
  const registerRenderError = useRegisterRenderError()
  return (
    <PageRenderer
      {...props}
      editorMode
      registerEditorApi={registerEditorApi}
      registerRenderError={registerRenderError}
      richTextActivation={editorRichTextActivation}
    />
  )
}

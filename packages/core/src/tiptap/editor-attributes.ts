import editorResetStyles from './editor-reset.module.css'

/** The attributes of an editor that renders a field in place: ProseMirror's reset styles and no focus ring. */
export const editorAttributes = {
  class: editorResetStyles['editor']!,
  style: 'outline: none;',
}

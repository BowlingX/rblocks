import { cx } from 'cva'

import editorResetStyles from './editor-reset.module.css'
import tableStyles from './table/tables.module.css'

/** The attributes of an editor that renders a field in place: ProseMirror's reset styles and no focus ring. */
export const editorAttributes = {
  class: cx(editorResetStyles['editor'], tableStyles['tables']),
  style: 'outline: none;',
}

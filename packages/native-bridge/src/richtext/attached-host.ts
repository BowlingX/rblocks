import { focusEditorAt } from '@rblocks/core/internal/cms/renderer/use-activated-editor.js'
import { isEqual } from 'es-toolkit'

import type { DocumentField } from '#protocol'

import type { AttachEditor } from './richtext-session.js'
import type { ActiveEditor, RichtextHost } from './use-richtext-bridge.js'

export interface AttachedHost extends RichtextHost {
  /** Takes the shown field's editor while it can be edited. */
  attach: AttachEditor
}

/** The host of a page that shows one field at a time, whose editor `attach` hands over; `richtext.activate` moves the caret of `field` only, and is not answered without one. */
export function attachedHost(field?: DocumentField): AttachedHost {
  let active: ActiveEditor | null = null
  return {
    active: () => active,
    attach(editor, assets) {
      const attached = { editor, assets }
      active = attached
      return () => {
        if (active === attached) active = null
      }
    },
    ...(field && {
      activate: (request) => {
        if (!active || !isEqual(request.field, field)) return false
        focusEditorAt(active.editor, request.initialSelection)
        return true
      },
    }),
    deactivate: () => active?.editor.commands.blur(),
    project: (rect) => rect,
  }
}

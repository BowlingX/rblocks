'use client'

import { memo, useCallback, useState } from 'react'

import type { Editor } from '@tiptap/core'

import { NodeSelection } from '@tiptap/pm/state'
import { useEditorState } from '@tiptap/react'
import { Crop } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { ImageEditValue } from '#cms/assets/image-edit'
import type { PixelSize } from '#ui/image-editor'

import { toStoredOptions } from '#cms/assets'
import { EMPTY_IMAGE_EDIT, ImageEditDialog } from '#cms/assets/image-edit'
import {
  intrinsicSizeOf,
  toImageEditValue,
} from '#fields/controls/asset-edit-value.js'
import { IconButton } from '#ui/icon-button'
import { Toolbar } from '#ui/toolbar'

import { readAssetNodeAttrs } from '../extensions/asset-attrs.js'
import { ASSET_NODE_NAME } from '../extensions/asset-node.js'
import { messages } from './edit-image-button.lang.js'
import { liveEditor } from './live-editor.js'

const CROP_ICON = <Crop />

/** Snapshotted at open: the dialog must not follow the selection while it edits. */
interface EditTarget {
  pos: number
  id: string
  intrinsicSize: PixelSize | null
  thumbhash: string | null
  value: ImageEditValue
}

function editTarget(editor: Editor | null): EditTarget | null {
  const live = liveEditor(editor)
  const selection = live?.state.selection
  if (!(selection instanceof NodeSelection)) return null
  if (selection.node.type.name !== ASSET_NODE_NAME) return null

  const attrs = readAssetNodeAttrs(selection.node.attrs)
  if (attrs.kind !== 'image' || !attrs.id) return null
  return {
    pos: selection.from,
    id: attrs.id,
    intrinsicSize: intrinsicSizeOf(attrs),
    thumbhash: attrs.thumbhash,
    value: toImageEditValue(attrs),
  }
}

interface EditImageButtonProps {
  editor: Editor | null
}

/** Takes no `assets` meta, so the dialog never sees the field's own transform. */
export const EditImageButton = memo(function EditImageButton({
  editor,
}: EditImageButtonProps) {
  const intl = useIntl()
  const [target, setTarget] = useState<EditTarget | null>(null)
  const [open, setOpen] = useState(false)
  const [session, setSession] = useState(0)

  const hasImage = useEditorState({
    editor,
    selector: ({ editor: ed }) => editTarget(ed) !== null,
  })

  const openDialog = useCallback(() => {
    const next = editTarget(editor)
    if (!next) return
    setTarget(next)
    setSession((current) => current + 1)
    setOpen(true)
  }, [editor])

  const handleApply = useCallback(
    (next: ImageEditValue) => {
      const live = liveEditor(editor)
      if (!live || !target) return
      // The document may have moved under the dialog.
      const node = live.state.doc.nodeAt(target.pos)
      if (node?.type.name !== ASSET_NODE_NAME) return
      if (node.attrs['id'] !== target.id) return

      live
        .chain()
        .focus()
        .setNodeSelection(target.pos)
        .updateAttributes(ASSET_NODE_NAME, {
          image: toStoredOptions(next.transform) ?? null,
          alt: next.alt,
          priority: next.priority ? true : null,
        })
        .run()
    },
    [editor, target],
  )

  return (
    <>
      {hasImage && (
        <Toolbar.Button
          render={
            <IconButton
              size="md"
              aria-label={intl.formatMessage(messages.editImage)}
              onClick={openDialog}
            >
              {CROP_ICON}
            </IconButton>
          }
        />
      )}
      <ImageEditDialog
        assetId={target?.id ?? null}
        intrinsicSize={target?.intrinsicSize ?? null}
        thumbhash={target?.thumbhash}
        value={target?.value ?? EMPTY_IMAGE_EDIT}
        onApply={handleApply}
        open={open}
        onOpenChange={setOpen}
        session={session}
      />
    </>
  )
})

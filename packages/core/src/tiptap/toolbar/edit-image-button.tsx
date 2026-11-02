'use client'

import { memo, useCallback, useState } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { Crop } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { ImageEditValue } from '#cms/assets/image-edit'
import type { RichTextAssetsMeta } from '#schema'

import { useAssetGone } from '#cms/assets/asset-records-context.js'
import { EMPTY_IMAGE_EDIT, ImageEditDialog } from '#cms/assets/image-edit'
import { richTextEditFeatures } from '#fields/controls/asset-edit-value.js'
import { liveEditor } from '#tiptap/toolbar-model/live-editor.js'
import { IconButton } from '#ui/icon-button'
import { Toolbar } from '#ui/toolbar'

import { messages } from './edit-image-button.lang.js'
import {
  type EditTarget,
  editTarget,
  selectedImageId,
  writeEdit,
} from './edit-image-target.js'
import { ToolbarTooltip } from './toolbar-tooltip.js'

const CROP_ICON = <Crop />

interface EditImageButtonProps {
  editor: Editor | null
  assets?: RichTextAssetsMeta | null
}

function useEditImageDialog(editor: Editor | null) {
  const [target, setTarget] = useState<EditTarget | null>(null)
  const [open, setOpen] = useState(false)
  const [session, setSession] = useState(0)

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
      if (live && target) writeEdit(live, target, next)
    },
    [editor, target],
  )
  return { target, open, setOpen, session, openDialog, handleApply }
}

export const EditImageButton = memo(function EditImageButton({
  editor,
  assets,
}: EditImageButtonProps) {
  const intl = useIntl()
  const dialog = useEditImageDialog(editor)
  const imageId = useEditorState({
    editor,
    selector: ({ editor: ed }) => selectedImageId(ed),
  })
  const gone = useAssetGone(imageId)

  return (
    <>
      {imageId !== null && (
        <ToolbarTooltip
          label={intl.formatMessage(messages.editImage)}
          render={
            <Toolbar.Button
              render={
                <IconButton
                  size="md"
                  disabled={gone}
                  aria-label={intl.formatMessage(messages.editImage)}
                  onClick={dialog.openDialog}
                >
                  {CROP_ICON}
                </IconButton>
              }
            />
          }
        />
      )}
      <ImageEditDialog
        assetId={dialog.target?.id ?? null}
        value={dialog.target?.value ?? EMPTY_IMAGE_EDIT}
        onApply={dialog.handleApply}
        open={dialog.open}
        onOpenChange={dialog.setOpen}
        session={dialog.session}
        {...richTextEditFeatures(assets)}
      />
    </>
  )
})

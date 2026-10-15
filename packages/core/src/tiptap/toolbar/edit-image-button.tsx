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
import { IconButton } from '#ui/icon-button'
import { Toolbar } from '#ui/toolbar'

import { messages } from './edit-image-button.lang.js'
import { type EditTarget, editTarget, writeEdit } from './edit-image-target.js'
import { liveEditor } from './live-editor.js'
import { ToolbarTooltip } from './toolbar-tooltip.js'

const CROP_ICON = <Crop />

interface EditImageButtonProps {
  editor: Editor | null
  assets?: RichTextAssetsMeta | null
}

export const EditImageButton = memo(function EditImageButton({
  editor,
  assets,
}: EditImageButtonProps) {
  const intl = useIntl()
  const [target, setTarget] = useState<EditTarget | null>(null)
  const [open, setOpen] = useState(false)
  const [session, setSession] = useState(0)

  const imageId = useEditorState({
    editor,
    selector: ({ editor: ed }) => editTarget(ed)?.id ?? null,
  })
  const gone = useAssetGone(imageId)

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
                  onClick={openDialog}
                >
                  {CROP_ICON}
                </IconButton>
              }
            />
          }
        />
      )}
      <ImageEditDialog
        assetId={target?.id ?? null}
        value={target?.value ?? EMPTY_IMAGE_EDIT}
        onApply={handleApply}
        open={open}
        onOpenChange={setOpen}
        session={session}
        {...richTextEditFeatures(assets)}
      />
    </>
  )
})

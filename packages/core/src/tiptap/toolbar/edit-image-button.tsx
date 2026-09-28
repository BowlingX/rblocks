'use client'

import { memo, useCallback, useState } from 'react'

import type { Editor } from '@tiptap/core'
import type { Node } from '@tiptap/pm/model'

import { useEditorState } from '@tiptap/react'
import { minBy } from 'es-toolkit'
import { Crop } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { ImageEditValue } from '#cms/assets/image-edit'
import type { RichTextAssetsMeta } from '#schema'

import { useAssetGone } from '#cms/assets/asset-records-context.js'
import { EMPTY_IMAGE_EDIT, ImageEditDialog } from '#cms/assets/image-edit'
import {
  diffImageEdit,
  richTextEditFeatures,
  toImageEditValue,
} from '#fields/controls/asset-edit-value.js'
import { IconButton } from '#ui/icon-button'
import { Toolbar } from '#ui/toolbar'

import {
  ASSET_NODE_NAME,
  readAssetNodeAttrs,
} from '../extensions/asset-attrs.js'
import { selectedAssetNode } from '../extensions/selected-asset-node.js'
import { messages } from './edit-image-button.lang.js'
import { liveEditor } from './live-editor.js'
import { ToolbarTooltip } from './toolbar-tooltip.js'

const CROP_ICON = <Crop />

/** Snapshotted at open: the dialog must not follow the selection while it edits. */
interface EditTarget {
  pos: number
  id: string
  value: ImageEditValue
}

function editTarget(editor: Editor | null): EditTarget | null {
  const selected = selectedAssetNode(editor)
  if (selected?.attrs.kind !== 'image' || !selected.attrs.id) return null
  return {
    pos: selected.pos,
    id: selected.attrs.id,
    value: toImageEditValue(selected.attrs),
  }
}

interface EditImageButtonProps {
  editor: Editor | null
  assets?: RichTextAssetsMeta | null
}

// The document may have moved under the dialog: the placement of the asset nearest to where it was.
function liveTarget(live: Editor, target: EditTarget) {
  const placements: { node: Node; pos: number }[] = []
  live.state.doc.descendants((node, pos) => {
    const placed =
      node.type.name === ASSET_NODE_NAME && node.attrs['id'] === target.id
    if (placed) placements.push({ node, pos })
  })
  return minBy(placements, ({ pos }) => Math.abs(pos - target.pos))
}

/** Writes only the attrs the dialog changed, so a concurrent edit of another attr survives. */
function writeEdit(live: Editor, target: EditTarget, next: ImageEditValue) {
  const found = liveTarget(live, target)
  if (!found) return
  const { node, pos } = found

  const { priority, ...diff } = diffImageEdit(
    target.value,
    next,
    readAssetNodeAttrs(node.attrs).metadata,
  )
  live
    .chain()
    .focus()
    .setNodeSelection(pos)
    .updateAttributes(ASSET_NODE_NAME, {
      ...diff,
      ...(priority !== undefined && { priority: priority || null }),
    })
    .run()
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

'use client'

import { memo, useCallback } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { Link, Unlink } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AssetFieldValue } from '#fields/asset/types.js'
import type { RichTextAssetsMeta } from '#schema'

import { AssetGalleryDialog } from '#cms/assets/gallery/asset-gallery-dialog.jsx'
import { IconButton } from '#ui/icon-button'
import { Toolbar } from '#ui/toolbar'

import { messages } from './asset-link-button.lang.js'
import { liveEditor } from './live-editor.js'
import { useGalleryPicker } from './use-gallery-picker.js'

const LINK_ICON = <Link />
const UNLINK_ICON = <Unlink />

interface AssetLinkButtonProps {
  editor: Editor | null
  assets?: RichTextAssetsMeta | null
}

export const AssetLinkButton = memo(function AssetLinkButton({
  editor,
  assets,
}: AssetLinkButtonProps) {
  const intl = useIntl()

  const state = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      const live = liveEditor(ed)
      const isActive = live?.isActive('assetLink') ?? false
      const hasSelection = live ? !live.state.selection.empty : false
      return {
        isActive,
        hasSelection,
        canLink:
          (hasSelection || isActive) &&
          (live?.can().setMark('assetLink') ?? false),
      }
    },
  })

  const handlePick = useCallback(
    (marker: AssetFieldValue) => {
      editor?.chain().focus().setAssetLink(marker).run()
    },
    [editor],
  )
  const { open, setOpen, openDialog, picker } = useGalleryPicker(
    assets?.accept,
    handlePick,
  )

  const handleUnset = useCallback(() => {
    editor?.chain().focus().unsetAssetLink().run()
  }, [editor])

  return (
    <>
      <Toolbar.Button
        render={
          <IconButton
            variant="ghost"
            aria-label={intl.formatMessage(messages.linkAsset)}
            disabled={!state?.canLink}
            onClick={openDialog}
          >
            {LINK_ICON}
          </IconButton>
        }
      />
      {state?.isActive && (
        <Toolbar.Button
          render={
            <IconButton
              variant="ghost"
              aria-label={intl.formatMessage(messages.removeAssetLink)}
              onClick={handleUnset}
            >
              {UNLINK_ICON}
            </IconButton>
          }
        />
      )}
      <AssetGalleryDialog open={open} onOpenChange={setOpen} picker={picker} />
    </>
  )
})

'use client'

import { memo, useCallback } from 'react'

import type { Editor } from '@tiptap/core'

import { useEditorState } from '@tiptap/react'
import { Captions } from 'lucide-react'
import { useIntl } from 'react-intl'

import { liveEditor } from '#tiptap/toolbar-model/live-editor.js'
import { ToggleButton } from '#ui/toggle-button'
import { Toolbar } from '#ui/toolbar'

import {
  selectedAssetNode,
  showSelectedAssetCaption,
} from '../extensions/selected-asset-node.js'
import { messages } from './asset-caption-toggle.lang.js'
import { ToolbarTooltip } from './toolbar-tooltip.js'

const CAPTION_ICON = <Captions />

/** Shows or hides the caption of the selected asset: on inherits it again, off stores `false`. */
export const AssetCaptionToggle = memo(function AssetCaptionToggle({
  editor,
}: {
  editor: Editor | null
}) {
  const intl = useIntl()
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const selected = selectedAssetNode(current)
      return (
        selected && {
          shown: selected.attrs.caption !== false,
          editable: current?.isEditable ?? false,
        }
      )
    },
  })

  const onPressedChange = useCallback(
    (pressed: boolean) => {
      const live = liveEditor(editor)
      if (live) showSelectedAssetCaption(live, pressed)
    },
    [editor],
  )

  if (!state) return null
  return (
    <ToolbarTooltip
      label={intl.formatMessage(messages.showCaption)}
      render={
        <Toolbar.Button
          render={
            <ToggleButton
              icon={CAPTION_ICON}
              aria-label={intl.formatMessage(messages.showCaption)}
              pressed={state.shown}
              disabled={!state.editable}
              onPressedChange={onPressedChange}
            />
          }
        />
      }
    />
  )
})

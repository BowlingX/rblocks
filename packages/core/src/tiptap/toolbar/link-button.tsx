'use client'

import {
  memo,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react'

import type { Editor } from '@tiptap/core'
import type { Transaction } from '@tiptap/pm/state'

import { useEditorState } from '@tiptap/react'
import { Link } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { RichTextAssetsMeta } from '#schema'

import {
  LINK_EDIT_META,
  LINK_MARK_NAME,
  readLinkMarkAttrs,
  setLinkMark,
} from '#tiptap/extensions'
import { ToggleButton } from '#ui/toggle-button'
import { Toolbar } from '#ui/toolbar'

import type { LinkFormValues } from './link-mark-values.js'

import { messages } from './link-button.lang.js'
import {
  EMPTY_LINK_FORM_VALUES,
  fromLinkAttrs,
  toLinkAttrs,
} from './link-mark-values.js'
import { LinkPopover } from './link-popover.js'
import { liveEditor } from './live-editor.js'

const LINK_ICON = <Link />

interface LinkButtonProps {
  editor: Editor | null
  assets?: RichTextAssetsMeta | null
}

export const LinkButton = memo(function LinkButton({
  editor,
  assets,
}: LinkButtonProps) {
  const intl = useIntl()
  const [open, setOpen] = useState(false)
  const [initialValues, setInitialValues] = useState<LinkFormValues>(
    EMPTY_LINK_FORM_VALUES,
  )
  const editorDomRef = useRef<HTMLElement | null>(null)

  const state = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      const live = liveEditor(ed)
      const isActive = live?.isActive(LINK_MARK_NAME) ?? false
      const hasSelection = live ? !live.state.selection.empty : false
      return {
        isActive,
        canLink:
          (hasSelection || isActive) &&
          (live?.can().setMark(LINK_MARK_NAME) ?? false),
      }
    },
  })
  const editing = state?.isActive ?? false

  // Snapshotted on open, so the form does not follow the selection while the
  // author is filling it in.
  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (next && editor) {
        editorDomRef.current = editor.view.dom as HTMLElement
        setInitialValues(
          fromLinkAttrs(
            readLinkMarkAttrs(editor.getAttributes(LINK_MARK_NAME)),
            { assetsEnabled: Boolean(assets) },
          ),
        )
      }
      setOpen(next)
    },
    [editor, assets],
  )

  // The mark flags the transaction; opening the picker on it is this button's
  // part, so it only happens where the button exists.
  const onTransaction = useEffectEvent(
    ({ transaction }: { transaction: Transaction }) => {
      if (transaction.getMeta(LINK_EDIT_META)) handleOpenChange(true)
    },
  )

  useEffect(() => {
    if (!editor) return
    editor.on('transaction', onTransaction)
    return () => {
      editor.off('transaction', onTransaction)
    }
  }, [editor])

  const handleSubmit = useCallback(
    (values: LinkFormValues) => {
      const value = toLinkAttrs(values)
      if (editor && value) setLinkMark(editor, value)
      setOpen(false)
    },
    [editor],
  )

  const handleRemove = useCallback(() => {
    editor?.chain().focus().unsetLink().run()
    setOpen(false)
  }, [editor])

  const title = intl.formatMessage(editing ? messages.editLink : messages.link)

  return (
    <LinkPopover
      open={open}
      onOpenChange={handleOpenChange}
      title={title}
      initialValues={initialValues}
      editing={editing}
      assets={assets}
      onSubmit={handleSubmit}
      onRemove={handleRemove}
      finalFocus={editorDomRef}
      trigger={
        <Toolbar.Button
          render={
            <ToggleButton
              icon={LINK_ICON}
              aria-label={title}
              pressed={editing}
              disabled={!state?.canLink}
            />
          }
        />
      }
    />
  )
})

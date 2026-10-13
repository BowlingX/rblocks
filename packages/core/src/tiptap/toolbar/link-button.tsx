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

function useLinkPopover({ editor, assets }: LinkButtonProps) {
  const [open, setOpen] = useState(false)
  const [initialValues, setInitialValues] = useState<LinkFormValues>(
    EMPTY_LINK_FORM_VALUES,
  )
  const finalFocus = useRef<HTMLElement | null>(null)

  // Snapshotted on open, so the form does not follow the selection while the
  // author is filling it in.
  const onOpenChange = useCallback(
    (next: boolean) => {
      if (next && editor) {
        finalFocus.current = editor.view.dom as HTMLElement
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
      if (transaction.getMeta(LINK_EDIT_META)) onOpenChange(true)
    },
  )

  useEffect(() => {
    if (!editor) return
    editor.on('transaction', onTransaction)
    return () => {
      editor.off('transaction', onTransaction)
    }
  }, [editor])

  const onSubmit = useCallback(
    (values: LinkFormValues) => {
      const value = toLinkAttrs(values)
      if (editor && value) setLinkMark(editor, value)
      setOpen(false)
    },
    [editor],
  )

  const onRemove = useCallback(() => {
    editor?.chain().focus().unsetLink().run()
    setOpen(false)
  }, [editor])

  return { open, onOpenChange, initialValues, finalFocus, onSubmit, onRemove }
}

export const LinkButton = memo(function LinkButton(props: LinkButtonProps) {
  const intl = useIntl()
  const popover = useLinkPopover(props)

  const state = useEditorState({
    editor: props.editor,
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
  const title = intl.formatMessage(editing ? messages.editLink : messages.link)

  return (
    <LinkPopover
      {...popover}
      title={title}
      editing={editing}
      assets={props.assets}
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

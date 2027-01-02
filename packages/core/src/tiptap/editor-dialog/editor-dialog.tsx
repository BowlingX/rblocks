'use client'

import { useCallback, useId, useMemo, useState } from 'react'

import type { Editor } from '@tiptap/react'

import { Maximize2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { BlockField } from '#tiptap/blocks'

import { richtextMenuKeys, useMenusFollowScroll } from '#tiptap/bubble-menu'
import { ContentControls } from '#tiptap/content-controls'
import { RemoteCaretFlags } from '#tiptap/extensions'
import { RichtextSlashMenu } from '#tiptap/slash'
import { useFocusText } from '#tiptap/use-focus-text.js'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { TooltipIconButton } from '#ui/icon-button'

import { messages } from './editor-dialog.lang.js'
import styles from './editor-dialog.module.css'
import { EditorPlace } from './editor-place.js'
import { StandingToolbar } from './standing-toolbar.js'

interface EditorDialogProps extends BlockField {
  editor: Editor
  title?: string | undefined
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  /** Once the window is gone */
  onClosed: () => void
  /** What shows once the editor has moved back */
  picture: Node | null
}

const DONE_BUTTON = <Button size="sm" />

interface DialogTextProps
  extends BlockField, Pick<EditorDialogProps, 'editor' | 'isOpen' | 'picture'> {
  popup: HTMLElement | null
}

/** The scrolled page with the text, its controls and the slash menu. */
function DialogText({
  editor,
  isOpen,
  picture,
  popup,
  ...field
}: DialogTextProps) {
  const [page, setPage] = useState<HTMLElement | null>(null)
  const id = useId()
  const menuKeys = useMemo(() => richtextMenuKeys(id), [id])
  useMenusFollowScroll(isOpen && page ? editor : null, menuKeys, page)
  return (
    <>
      <div className={styles['view']}>
        <div ref={setPage} className={styles['page']}>
          <EditorPlace
            editor={editor}
            isHere={isOpen}
            picture={picture}
            className={styles['text']}
          />
          {isOpen && <ContentControls editor={editor} isClipped {...field} />}
        </div>
        {isOpen && <RemoteCaretFlags editor={editor} isContained />}
      </div>
      {isOpen && popup && (
        <RichtextSlashMenu
          editor={editor}
          appendTo={popup}
          pluginKey={menuKeys.slash}
          {...field}
        />
      )}
    </>
  )
}

/** The editor of a field in a large window, with its tools always in view. */
export function EditorDialog({
  editor,
  title,
  isOpen,
  onOpenChange,
  onClosed,
  picture,
  ...field
}: EditorDialogProps) {
  const intl = useIntl()
  const [popup, setPopup] = useState<HTMLElement | null>(null)
  const focusText = useFocusText(editor)
  const handleOpenChangeComplete = useCallback(
    (open: boolean) => {
      if (!open) onClosed()
    },
    [onClosed],
  )
  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={handleOpenChangeComplete}
    >
      <Dialog.Window
        ref={setPopup}
        size="wide"
        initialFocus={focusText}
        finalFocus={focusText}
      >
        <Dialog.Header
          title={title ?? intl.formatMessage(messages.untitled)}
          suffix={
            <Dialog.Close render={DONE_BUTTON}>
              {intl.formatMessage(messages.done)}
            </Dialog.Close>
          }
        />
        <Dialog.Body fill className={styles['body']}>
          <StandingToolbar editor={editor} {...field} />
          <DialogText
            editor={editor}
            isOpen={isOpen}
            picture={picture}
            popup={popup}
            {...field}
          />
        </Dialog.Body>
      </Dialog.Window>
    </Dialog.Root>
  )
}

/** Opens a field's editor in the dialog. */
export function OpenEditorButton({ onClick }: { onClick: () => void }) {
  const label = useIntl().formatMessage(messages.open)
  return (
    <TooltipIconButton label={label} icon={<Maximize2 />} onClick={onClick} />
  )
}

'use client'

import { useMemo, useState } from 'react'

import type { Editor } from '@tiptap/react'

import { Maximize2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { BlockField } from '#tiptap/blocks'

import { ContentControls } from '#tiptap/content-controls'
import { RichtextSlashMenu } from '#tiptap/slash'
import { useFocusText } from '#tiptap/use-focus-text.js'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { IconButton } from '#ui/icon-button'
import { WithTooltip } from '#ui/tooltip'

import { messages } from './editor-dialog.lang.js'
import styles from './editor-dialog.module.css'
import { EditorPlace } from './editor-place.js'
import { StandingToolbar } from './standing-toolbar.js'

interface EditorDialogProps extends BlockField {
  editor: Editor
  title?: string | undefined
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  /** What shows once the editor has moved back */
  picture: Node | null
  /** Unique per field */
  pluginKey: string
}

const DONE_BUTTON = <Button size="sm" />

/** The editor of a field in a large window, with its tools always in view. */
export function EditorDialog({
  editor,
  title,
  isOpen,
  onOpenChange,
  picture,
  pluginKey,
  ...field
}: EditorDialogProps) {
  const intl = useIntl()
  const [popup, setPopup] = useState<HTMLElement | null>(null)
  const focusText = useFocusText(editor)
  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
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
          <div className={styles['page']}>
            <EditorPlace
              editor={editor}
              isHere={isOpen}
              picture={picture}
              className={styles['text']}
            />
            {isOpen && <ContentControls editor={editor} isClipped {...field} />}
          </div>
          {isOpen && popup && (
            <RichtextSlashMenu
              editor={editor}
              appendTo={popup}
              pluginKey={pluginKey}
              {...field}
            />
          )}
        </Dialog.Body>
      </Dialog.Window>
    </Dialog.Root>
  )
}

/** Opens a field's editor in the dialog. */
export function OpenEditorButton({ onClick }: { onClick: () => void }) {
  const label = useIntl().formatMessage(messages.open)
  const render = useMemo(
    () => (
      <IconButton aria-label={label} onClick={onClick}>
        <Maximize2 />
      </IconButton>
    ),
    [label, onClick],
  )
  return <WithTooltip label={label} render={render} />
}

'use client'

import {
  type ComponentProps,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'

import type { Editor } from '@tiptap/core'

import { BubbleMenu } from '@tiptap/react/menus'
import { cx } from 'cva'
import { useIntl } from 'react-intl'

import type { RichTextAssetsMeta, SingleBlockConfig } from '#schema'

import bubbleStyles from '#tiptap/bubble-menu/styles.module.css'

import { messages } from './richtext-slash-menu.lang.js'
import styles from './richtext-slash-menu.module.css'
import {
  type SlashAssetRequest,
  SlashAssetDialog,
} from './slash-asset-dialog.js'
import {
  type SlashCommand,
  buildSlashCommands,
  filterSlashCommands,
  hasSlashCommands,
} from './slash-commands.js'
import { SlashMenuListbox } from './slash-menu-listbox.js'
import {
  type SlashKeyHandler,
  type SlashRange,
  type SlashTriggerState,
  dispatchSlashMenuMeta,
  isSlashActive,
} from './slash-trigger.js'
import { useSlashMenuKeyboard } from './use-slash-menu-keyboard.js'
import { useSlashTrigger } from './use-slash-trigger.js'

type ReactBubbleMenuProps = ComponentProps<typeof BubbleMenu>

const BASE_OFFSET = 8

function sessionOf(state: SlashTriggerState | null) {
  const range = state?.range ?? null
  return { range, query: range?.query ?? null }
}

function buildMenuOptions(
  getReferenceScale: (() => number) | undefined,
  setPositioned: (positioned: boolean) => void,
): ReactBubbleMenuProps['options'] {
  return {
    placement: 'bottom-start',
    offset: getReferenceScale
      ? () => BASE_OFFSET * getReferenceScale()
      : BASE_OFFSET,
    onUpdate: () => setPositioned(true),
    onHide: () => setPositioned(false),
  }
}

function menuClassName(
  positioned: boolean,
  className: string | undefined,
  hidden: boolean | undefined,
) {
  return cx(
    styles['menu'],
    !positioned && styles['unpositioned'],
    className,
    hidden && bubbleStyles['hidden'],
  )
}

interface RichtextSlashMenuProps extends Pick<
  ReactBubbleMenuProps,
  'getReferencedVirtualElement' | 'className'
> {
  editor: Editor | null
  assets?: RichTextAssetsMeta | null
  singleBlock?: SingleBlockConfig | null
  /** Unique per mount and distinct from the bubble menu's plugin key. */
  pluginKey: string
  /** Portal target; pass `usePortalContainer()` so the menu inherits the theme scope. */
  appendTo?: ReactBubbleMenuProps['appendTo'] | null
  /** Hides the menu while the canvas transforms. */
  hidden?: boolean
  /** Current canvas zoom; scales the gap between the menu and the caret. */
  getReferenceScale?: () => number
  ref?: Ref<HTMLDivElement>
}

export function RichtextSlashMenu({
  editor,
  assets,
  singleBlock,
  pluginKey,
  appendTo,
  getReferencedVirtualElement,
  className,
  hidden,
  getReferenceScale,
  ref,
}: RichtextSlashMenuProps) {
  const intl = useIntl()
  const listboxId = useId()
  const [dialogRequest, setDialogRequest] = useState<SlashAssetRequest | null>(
    null,
  )
  const [positioned, setPositioned] = useState(false)

  const enabled = hasSlashCommands({ singleBlock, assets })
  const commands = useMemo(
    () => buildSlashCommands(assets, intl),
    [assets, intl],
  )

  const executeCommand = useCallback(
    (command: SlashCommand, range: SlashRange) => {
      if (!editor) return
      editor
        .chain()
        .focus()
        .deleteRange({ from: range.from, to: range.to })
        .run()
      setDialogRequest({ accept: command.accept })
    },
    [editor],
  )

  const dismiss = useCallback(
    () => dispatchSlashMenuMeta(editor, pluginKey, 'hide'),
    [editor, pluginKey],
  )

  const keyHandlerRef = useRef<SlashKeyHandler | null>(null)
  const getHandler = useCallback(() => keyHandlerRef.current, [])

  const { trigger, state } = useSlashTrigger({
    editor,
    menuKey: pluginKey,
    enabled,
    getHandler,
  })

  const active = isSlashActive(state)
  const { range, query } = sessionOf(state)

  const filtered = useMemo(
    () => filterSlashCommands(commands, query ?? ''),
    [commands, query],
  )

  const { activeIndex, setHighlightIndex } = useSlashMenuKeyboard({
    handlerRef: keyHandlerRef,
    active,
    filtered,
    sessionFrom: range && range.from,
    query,
    onExecute: executeCommand,
    onDismiss: dismiss,
  })

  // Re-anchor after React committed the list content: the bubble menu
  // measures the popup synchronously on show, before this render flushed.
  useEffect(() => {
    if (active) dispatchSlashMenuMeta(editor, pluginKey, 'updatePosition')
  }, [active, filtered.length, editor, pluginKey])

  const shouldShow = useCallback<
    NonNullable<ReactBubbleMenuProps['shouldShow']>
  >(
    ({ editor: menuEditor, view, state: editorState }) =>
      view.hasFocus() &&
      menuEditor.isEditable &&
      isSlashActive(trigger.key.getState(editorState)),
    [trigger],
  )

  const options = useMemo(
    () => buildMenuOptions(getReferenceScale, setPositioned),
    [getReferenceScale],
  )

  const handleSelect = useCallback(
    (command: SlashCommand) => {
      if (range) executeCommand(command, range)
    },
    [range, executeCommand],
  )

  if (!editor || !enabled) return null

  return (
    <>
      <BubbleMenu
        ref={ref}
        editor={editor}
        appendTo={appendTo ?? undefined}
        getReferencedVirtualElement={getReferencedVirtualElement}
        shouldShow={shouldShow}
        pluginKey={pluginKey}
        options={options}
        className={menuClassName(positioned, className, hidden)}
      >
        <SlashMenuListbox
          listboxId={listboxId}
          label={intl.formatMessage(messages.insertBlock)}
          emptyLabel={intl.formatMessage(messages.noResults)}
          commands={filtered}
          activeIndex={activeIndex}
          active={active}
          onHighlight={setHighlightIndex}
          onSelect={handleSelect}
        />
      </BubbleMenu>
      {dialogRequest && (
        <SlashAssetDialog editor={editor} request={dialogRequest} />
      )}
    </>
  )
}

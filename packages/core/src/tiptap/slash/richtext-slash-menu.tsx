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

interface UseSlashMenuSessionParams {
  editor: Editor | null
  pluginKey: string
  enabled: boolean
  commands: readonly SlashCommand[]
  onExecute: (command: SlashCommand, range: SlashRange) => void
}

function sessionOf(state: SlashTriggerState | null) {
  const range = state?.range ?? null
  return { range, query: range?.query ?? null }
}

function useSlashMenuTrigger(
  editor: Editor | null,
  pluginKey: string,
  enabled: boolean,
) {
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

  const shouldShow = useCallback<
    NonNullable<ReactBubbleMenuProps['shouldShow']>
  >(
    ({ editor: menuEditor, view, state: editorState }) =>
      view.hasFocus() &&
      menuEditor.isEditable &&
      isSlashActive(trigger.key.getState(editorState)),
    [trigger],
  )

  return { keyHandlerRef, state, dismiss, shouldShow }
}

function useSlashMenuSession({
  editor,
  pluginKey,
  enabled,
  commands,
  onExecute,
}: UseSlashMenuSessionParams) {
  const { keyHandlerRef, state, dismiss, shouldShow } = useSlashMenuTrigger(
    editor,
    pluginKey,
    enabled,
  )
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
    onExecute,
    onDismiss: dismiss,
  })

  // Re-anchor after React committed the list content: the bubble menu
  // measures the popup synchronously on show, before this render flushed.
  useEffect(() => {
    if (active) dispatchSlashMenuMeta(editor, pluginKey, 'updatePosition')
  }, [active, filtered.length, editor, pluginKey])

  const onSelect = useCallback(
    (command: SlashCommand) => {
      if (range) onExecute(command, range)
    },
    [range, onExecute],
  )

  return {
    shouldShow,
    listbox: {
      commands: filtered,
      activeIndex,
      active,
      onHighlight: setHighlightIndex,
      onSelect,
    },
  }
}

function useMenuPlacement(getReferenceScale: (() => number) | undefined) {
  const [positioned, setPositioned] = useState(false)
  const options = useMemo<ReactBubbleMenuProps['options']>(
    () => ({
      placement: 'bottom-start',
      offset: getReferenceScale
        ? () => BASE_OFFSET * getReferenceScale()
        : BASE_OFFSET,
      onUpdate: () => setPositioned(true),
      onHide: () => setPositioned(false),
    }),
    [getReferenceScale],
  )
  return { positioned, options }
}

function useSlashCommandRunner(editor: Editor | null) {
  const [dialogRequest, setDialogRequest] = useState<SlashAssetRequest | null>(
    null,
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

  return { dialogRequest, executeCommand }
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
  className,
  hidden,
  getReferenceScale,
  ...bubbleProps
}: RichtextSlashMenuProps) {
  const intl = useIntl()
  const listboxId = useId()
  const enabled = hasSlashCommands({ singleBlock, assets })
  const commands = useMemo(
    () => buildSlashCommands(assets, intl),
    [assets, intl],
  )

  const { dialogRequest, executeCommand } = useSlashCommandRunner(editor)
  const { shouldShow, listbox } = useSlashMenuSession({
    editor,
    pluginKey,
    enabled,
    commands,
    onExecute: executeCommand,
  })
  const { positioned, options } = useMenuPlacement(getReferenceScale)

  if (!editor || !enabled) return null

  return (
    <>
      <BubbleMenu
        {...bubbleProps}
        editor={editor}
        appendTo={appendTo ?? undefined}
        shouldShow={shouldShow}
        pluginKey={pluginKey}
        options={options}
        className={menuClassName(positioned, className, hidden)}
      >
        <SlashMenuListbox
          listboxId={listboxId}
          label={intl.formatMessage(messages.insertBlock)}
          emptyLabel={intl.formatMessage(messages.noResults)}
          {...listbox}
        />
      </BubbleMenu>
      {dialogRequest && (
        <SlashAssetDialog editor={editor} request={dialogRequest} />
      )}
    </>
  )
}

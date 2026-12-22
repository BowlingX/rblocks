import type { HotkeyChord } from '@tanstack/react-hotkeys'
import type { MessageDescriptor } from 'react-intl'

import { messages } from './catalog.lang.js'

export interface ShortcutDefinition {
  /** The binding shown in menus, tooltips and the help dialog */
  keys: HotkeyChord
  /** Further bindings for the same action */
  alternates?: readonly HotkeyChord[]
  label: MessageDescriptor
}

export interface ShortcutGroup {
  id: string
  label: MessageDescriptor
  shortcuts: readonly ShortcutDefinition[]
}

/** Every keyboard shortcut of the editor, for bindings and displays; the text formatting entries mirror TipTap's built-in keymaps. */
export const shortcuts = {
  undo: { keys: 'Mod+Z', label: messages.undo },
  redo: { keys: 'Mod+Shift+Z', alternates: ['Mod+Y'], label: messages.redo },
  showShortcuts: { keys: 'Mod+/', label: messages.showShortcuts },
  selectTool: { keys: 'V', label: messages.selectTool },
  handTool: { keys: 'H', label: messages.handTool },
  pan: { keys: 'Space', label: messages.pan },
  zoomIn: { keys: 'Mod++', alternates: ['Mod+='], label: messages.zoomIn },
  zoomOut: { keys: 'Mod+-', label: messages.zoomOut },
  zoomTo100: { keys: 'Mod+0', label: messages.zoomTo100 },
  zoomToFit: { keys: 'Mod+1', label: messages.zoomToFit },
  addComponent: { keys: 'A', label: messages.addComponent },
  deleteNode: {
    keys: 'Backspace',
    alternates: ['Delete'],
    label: messages.deleteNode,
  },
  deselect: { keys: 'Escape', label: messages.deselect },
  selectPrevious: { keys: 'ArrowUp', label: messages.selectPrevious },
  selectNext: { keys: 'ArrowDown', label: messages.selectNext },
  selectParent: { keys: 'ArrowLeft', label: messages.selectParent },
  selectChild: { keys: 'ArrowRight', label: messages.selectChild },
  moveNodeUp: { keys: 'Alt+ArrowUp', label: messages.moveNodeUp },
  moveNodeDown: { keys: 'Alt+ArrowDown', label: messages.moveNodeDown },
  copy: { keys: 'Mod+C', label: messages.copy },
  cut: { keys: 'Mod+X', label: messages.cut },
  paste: { keys: 'Mod+V', label: messages.paste },
  bold: { keys: 'Mod+B', label: messages.bold },
  italic: { keys: 'Mod+I', label: messages.italic },
  strike: { keys: 'Mod+Shift+S', label: messages.strikethrough },
  code: { keys: 'Mod+E', label: messages.inlineCode },
  highlight: { keys: 'Mod+Shift+H', label: messages.highlight },
  blockquote: { keys: 'Mod+Shift+B', label: messages.blockquote },
  codeBlock: { keys: 'Mod+Alt+C', label: messages.codeBlock },
  bulletList: { keys: 'Mod+Shift+8', label: messages.bulletList },
  orderedList: { keys: 'Mod+Shift+7', label: messages.orderedList },
  alignLeft: { keys: 'Mod+Shift+L', label: messages.alignLeft },
  alignCenter: { keys: 'Mod+Shift+E', label: messages.alignCenter },
  alignRight: { keys: 'Mod+Shift+R', label: messages.alignRight },
  justify: { keys: 'Mod+Shift+J', label: messages.justify },
  nextDevice: { keys: 'Mod+.', label: messages.nextDevice },
  previousDevice: { keys: 'Mod+,', label: messages.previousDevice },
  exitPreview: { keys: 'Escape', label: messages.exitPreview },
} satisfies Record<string, ShortcutDefinition>

/** The help dialog's sections, one per scope in which the shortcuts apply. */
export const shortcutGroups: readonly ShortcutGroup[] = [
  {
    id: 'general',
    label: messages.general,
    shortcuts: [shortcuts.undo, shortcuts.redo, shortcuts.showShortcuts],
  },
  {
    id: 'canvas',
    label: messages.canvas,
    shortcuts: [
      shortcuts.selectTool,
      shortcuts.handTool,
      shortcuts.pan,
      shortcuts.zoomIn,
      shortcuts.zoomOut,
      shortcuts.zoomTo100,
      shortcuts.zoomToFit,
    ],
  },
  {
    id: 'selection',
    label: messages.selection,
    shortcuts: [
      shortcuts.addComponent,
      shortcuts.deleteNode,
      shortcuts.deselect,
      shortcuts.selectPrevious,
      shortcuts.selectNext,
      shortcuts.selectParent,
      shortcuts.selectChild,
      shortcuts.moveNodeUp,
      shortcuts.moveNodeDown,
      shortcuts.copy,
      shortcuts.cut,
      shortcuts.paste,
    ],
  },
  {
    id: 'text',
    label: messages.text,
    shortcuts: [
      shortcuts.bold,
      shortcuts.italic,
      shortcuts.strike,
      shortcuts.code,
      shortcuts.highlight,
      shortcuts.blockquote,
      shortcuts.codeBlock,
      shortcuts.bulletList,
      shortcuts.orderedList,
      shortcuts.alignLeft,
      shortcuts.alignCenter,
      shortcuts.alignRight,
      shortcuts.justify,
    ],
  },
  {
    id: 'preview',
    label: messages.preview,
    shortcuts: [
      shortcuts.nextDevice,
      shortcuts.previousDevice,
      shortcuts.exitPreview,
    ],
  },
]

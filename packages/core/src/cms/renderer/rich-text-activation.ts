import type { ComponentType, ReactNode } from 'react'

import type { Editor } from '@tiptap/react'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  SingleBlockConfig,
} from '#schema'

import type { PageDocument, SchemaRegistry } from '../document.js'

/** A rich-text field of a rendered node, with the configuration its menus and hints adapt to. */
export interface RichTextFieldRef {
  nodeId: string
  fieldPath: string
  singleBlock?: SingleBlockConfig | null
  assets?: RichTextAssetsMeta | null
}

/** Where the caret goes when a field activates: its end, a document position, the position nearest a point in the frame's client coordinates, or a range of document positions to select. */
export type RichTextInitialSelection =
  | 'end'
  | number
  | { x: number; y: number }
  | { from: number; to: number }

export interface RichTextActivationState {
  /** The field is edited in place. */
  active: boolean
  /** Placeholder of an empty block in the focused field, e.g. a hint at slash commands. */
  slashHint?: string | null
  /** Caret placement when the field activates; its end by default. */
  initialSelection?: RichTextInitialSelection
  /** Also focuses a field that mounts active, e.g. the only field of a full screen editor; only a field that turns active takes focus by default. */
  focusOnMount?: boolean
  /** Called on Escape while the field is active; the field stays active until its state says otherwise. */
  onExit?: () => void
}

export interface RichTextActivationFieldProps extends RichTextFieldRef {
  /** Renders the field in the given state. */
  children: (state: RichTextActivationState) => ReactNode
}

export interface RichTextActivationChromeProps extends RichTextFieldRef {
  editor: Editor
  /** The document the field belongs to. */
  doc: PageDocument<SchemaRegistry>
  features?: RichTextFieldMeta['features']
}

/**
 * Makes rendered rich-text fields editable in place. Fields inside a symbol
 * never activate. While a field is active, clicks on its node and Tab stay
 * inside it.
 */
export interface RichTextActivation {
  /** Rendered around every rich-text field; decides whether it is edited in place, where its caret goes and which hint it shows. */
  Field: ComponentType<RichTextActivationFieldProps>
  /** Menus and bindings around the active field's editor, mounted only while it is active. */
  Chrome?: ComponentType<RichTextActivationChromeProps>
}

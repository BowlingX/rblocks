import type { ComponentType, ReactNode } from 'react'

import type { Editor } from '@tiptap/react'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  SingleBlockConfig,
} from '#schema'

/** A rich-text field of a rendered node, with the configuration its menus and hints adapt to. */
export interface RichTextFieldRef {
  nodeId: string
  fieldPath: string
  singleBlock?: SingleBlockConfig | null
  assets?: RichTextAssetsMeta | null
}

export interface RichTextActivationState {
  /** The field is edited in place. */
  active: boolean
  /** Placeholder of an empty block in the focused field, e.g. a hint at slash commands. */
  slashHint?: string | null
}

export interface RichTextActivationFieldProps extends RichTextFieldRef {
  /** Renders the field in the given state. */
  children: (state: RichTextActivationState) => ReactNode
}

export interface RichTextActivationChromeProps extends RichTextFieldRef {
  editor: Editor
  features?: RichTextFieldMeta['features']
}

/** Makes rendered rich-text fields editable in place. Fields inside a symbol never activate. */
export interface RichTextActivation {
  /** Rendered around every rich-text field; decides whether it is edited in place and which hint it shows. */
  Field: ComponentType<RichTextActivationFieldProps>
  /** Menus and bindings around the active field's editor, mounted only while it is active. */
  Chrome?: ComponentType<RichTextActivationChromeProps>
}

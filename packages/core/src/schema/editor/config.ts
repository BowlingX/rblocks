import type { z } from 'zod'

import type { EditorAction } from './actions.js'
import type { EditorApiDecl, EditorApiMethods } from './api.js'
import type { SpacingKnob } from './spacing.js'

/**
 * The stored plain value shape of a component's props — what canvas actions
 * and knobs read and write. Richtext appears as its stored document value and
 * external fields as their stored input, never the resolved data.
 */
export type EditorWritableProps<TProps extends z.ZodObject<z.ZodRawShape>> =
  z.infer<TProps>

export interface ComponentEditorConfig<
  TProps extends z.ZodObject<z.ZodRawShape> = z.ZodObject<z.ZodRawShape>,
  TApi extends EditorApiMethods = EditorApiMethods,
> {
  /** Contract for the imperative per-instance API actions may call. */
  api?: EditorApiDecl<TApi>
  /**
   * Buttons in the selection-overlay toolbar; the first two render inline, the
   * rest collapse into an overflow menu.
   */
  actions?: readonly EditorAction<EditorWritableProps<TProps>, TApi>[]
  /** Draggable value handles on the node's box edges. */
  spacing?: readonly SpacingKnob<EditorWritableProps<TProps>>[]
  /**
   * Shallow prop overrides applied ONLY in the editor canvas render;
   * Usefully to e.g. disable certain behaviour like animations, autoplay's etc. within the editor
   */
  overrideProps?: Partial<EditorWritableProps<TProps>>
}

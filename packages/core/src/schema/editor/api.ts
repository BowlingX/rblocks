declare const API_BRAND: unique symbol

export type EditorApiMethods = Record<string, (...args: never[]) => unknown>

/**
 * Phantom-typed declaration of the imperative API a component exposes to
 * editor-canvas actions via its `editorApiRef` prop. Carries no runtime data.
 */
export interface EditorApiDecl<
  TApi extends EditorApiMethods = EditorApiMethods,
> {
  readonly [API_BRAND]?: TApi
}

/**
 * Declares the editor API a component exposes via `editorApiRef`; actions,
 * `icon` and `disabled` receive it as `api`. Use a type alias, not an interface.
 *
 *     editor: { api: editorApi<{ nextSlide(): void; slideIndex(): number }>() }
 */
export function editorApi<
  TApi extends EditorApiMethods,
>(): EditorApiDecl<TApi> {
  return {}
}

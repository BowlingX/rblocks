declare const API_BRAND: unique symbol

export type EditorApiMethods = Record<string, (...args: never[]) => void>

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
 * Declares the editor API contract of a component schema. The component
 * implements it with `useImperativeHandle(editorApiRef, ...)`; actions call it
 * through `context.api`. Declare methods inline or via a type alias (not an
 * interface) so the contract satisfies `EditorApiMethods`.
 *
 *     editor: { api: editorApi<{ nextSlide(): void }>() }
 */
export function editorApi<
  TApi extends EditorApiMethods,
>(): EditorApiDecl<TApi> {
  return {}
}

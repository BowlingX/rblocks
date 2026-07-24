import type { ReactNode } from 'react'

import type { EditorApiMethods } from './api.js'

export interface EditorActionContext<
  P,
  TApi extends EditorApiMethods = EditorApiMethods,
> {
  /**
   * Live writable draft of the node's stored props. Assignments persist to the
   * document, sync to all collaborators and affect the published page.
   */
  props: P
  /**
   * The component's declared editor API (see `editorApi`). Calls fan out to
   * every mounted canvas instance of the node and are never persisted.
   */
  api: TApi
}

export interface EditorAction<
  P,
  TApi extends EditorApiMethods = EditorApiMethods,
> {
  /** Stable identifier; used as the React key and for overflow-menu wiring. */
  id: string
  /** Button label and tooltip; plain string like `displayLabel`. */
  label: string
  /** Icon rendered in the overlay toolbar, e.g. a lucide element. */
  icon?: ReactNode
  /** Runs on click inside a single Yjs transaction (one undo step). */
  run(context: EditorActionContext<P, TApi>): void
  /** Re-evaluated against current prop values whenever they change. */
  disabled?(props: Readonly<P>): boolean
}

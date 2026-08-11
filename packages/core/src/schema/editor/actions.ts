import type { ReactNode } from 'react'

import type { EditorApiMethods } from './api.js'

export interface EditorActionContext<
  P,
  TApi extends EditorApiMethods = EditorApiMethods,
> {
  /**
   * Live writable draft of the node's stored props; assignments persist,
   * sync to collaborators, and affect the published page.
   */
  props: P
  /**
   * The component's declared editor API (see `editorApi`); fans out to every
   * mounted canvas instance of the node and is never persisted.
   */
  api: TApi
}

type EditorActionIcon<P> = {
  resolve(props: Readonly<P>): ReactNode
}['resolve']

export interface EditorAction<
  P,
  TApi extends EditorApiMethods = EditorApiMethods,
> {
  /** Stable identifier; used as the React key and for overflow-menu wiring. */
  id: string
  /** Button label and tooltip; plain string like `displayLabel`. */
  label: string
  /**
   * Icon rendered in the overlay toolbar. Pass a function to derive the icon
   * from current prop values; it re-runs on every prop change, so keep it
   * cheap and pure.
   */
  icon?: ReactNode | EditorActionIcon<P>
  /** Runs on click inside a single Yjs transaction (one undo step). */
  run(context: EditorActionContext<P, TApi>): void
  /** Re-evaluated against current prop values whenever they change. */
  disabled?(props: Readonly<P>): boolean
}

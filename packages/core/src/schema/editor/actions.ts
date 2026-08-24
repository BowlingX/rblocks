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
   * mounted canvas instance and is never persisted.
   */
  api: TApi
}

type EditorActionIcon<P, TApi extends EditorApiMethods> = {
  resolve(props: Readonly<P>, api: TApi): ReactNode
}['resolve']

export interface EditorAction<
  P,
  TApi extends EditorApiMethods = EditorApiMethods,
> {
  /** Stable identifier; used as the React key and for overflow-menu wiring. */
  id: string
  /** Button label and tooltip; plain string like `displayLabel`. */
  label: string
  /** Toolbar icon; a function derives it from the current props and editor api. */
  icon?: ReactNode | EditorActionIcon<P, TApi>
  /** Runs on click inside a single Yjs transaction (one undo step). */
  run(context: EditorActionContext<P, TApi>): void
  /** Re-evaluated whenever props or the editor api change. */
  disabled?(props: Readonly<P>, api: TApi): boolean
}

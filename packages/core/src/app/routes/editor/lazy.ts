'use client'

import { lazy } from 'react'

const loadWorkspace = () => import('#app/routes/editor/workspace.jsx')

/** The signed-in editor as one chunk group, kept out of the sign-in and auth screens. */
export const LazyWorkspace = lazy(() =>
  loadWorkspace().then((module) => ({ default: module.Workspace })),
)

export const LazyDocumentRoute = lazy(() =>
  loadWorkspace().then((module) => ({ default: module.DocumentRoute })),
)

/** Starts loading the signed-in editor, e.g. once the session is known, so it arrives with the app routes. */
export function preloadWorkspace() {
  void loadWorkspace()
}

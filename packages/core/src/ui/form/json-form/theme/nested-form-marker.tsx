'use client'

import { type PropsWithChildren, createContext, use } from 'react'

const InsideJsonFormContext = createContext(false)

export function useInsideJsonForm() {
  return use(InsideJsonFormContext)
}

export function InsideJsonFormMarker({ children }: PropsWithChildren) {
  return <InsideJsonFormContext value={true}>{children}</InsideJsonFormContext>
}

/**
 * Marks a subtree as owning its node context again, so a form mounted below an
 * explicit `ExternalDataProvider` or `YjsFormProvider` keeps it.
 */
export function OwnNodeContextBoundary({ children }: PropsWithChildren) {
  return <InsideJsonFormContext value={false}>{children}</InsideJsonFormContext>
}

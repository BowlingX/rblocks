'use client'

import type { PropsWithChildren } from 'react'

import { ExternalDataContext } from './external-data-context.js'
import {
  InsideJsonFormMarker,
  useInsideJsonForm,
} from './nested-form-marker.js'
import { YjsFormContext } from './yjs-form-context.js'

/**
 * Drops the node-scoped contexts for a form rendered inside another form.
 */
export function NestedFormBoundary({ children }: PropsWithChildren) {
  if (!useInsideJsonForm()) {
    return <InsideJsonFormMarker>{children}</InsideJsonFormMarker>
  }
  return (
    <ExternalDataContext value={null}>
      <YjsFormContext value={null}>{children}</YjsFormContext>
    </ExternalDataContext>
  )
}

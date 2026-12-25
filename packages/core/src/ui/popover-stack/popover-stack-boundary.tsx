import type { ReactNode, RefObject } from 'react'

import {
  type GoBack,
  GoBackRefContext,
  PopoverStackContext,
  StackPageContext,
} from './popover-stack-context.js'

interface PopoverStackBoundaryProps {
  /** Receives how the stack inside goes back a page. */
  goBackRef?: RefObject<GoBack | null> | undefined
  children: ReactNode
}

/** Keeps a popup that opens over a stack out of that stack. */
export function PopoverStackBoundary({
  goBackRef,
  children,
}: PopoverStackBoundaryProps) {
  return (
    <PopoverStackContext value={null}>
      <StackPageContext value={null}>
        <GoBackRefContext value={goBackRef ?? null}>
          {children}
        </GoBackRefContext>
      </StackPageContext>
    </PopoverStackContext>
  )
}

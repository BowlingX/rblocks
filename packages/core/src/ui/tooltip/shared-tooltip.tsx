'use client'

import { type ReactNode, createContext, memo, use, useState } from 'react'

import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'

import { TooltipPopup } from './tooltip-parts.js'

type SharedTooltipHandle = BaseTooltip.Handle<ReactNode>

const SharedTooltipContext = createContext<SharedTooltipHandle | null>(null)

/** The handle of the surrounding {@link SharedTooltip}, or null outside one. */
export function useSharedTooltip() {
  return use(SharedTooltipContext)
}

const renderPayload = ({ payload }: { payload: ReactNode | undefined }) => (
  <TooltipPopup>{payload}</TooltipPopup>
)

const SharedTooltipRoot = memo(function SharedTooltipRoot({
  handle,
}: {
  handle: SharedTooltipHandle
}) {
  return <BaseTooltip.Root handle={handle}>{renderPayload}</BaseTooltip.Root>
})

/**
 * One tooltip for all tooltip triggers inside, e.g. the rows of a long list:
 * each trigger passes its content along instead of mounting a tooltip of its own.
 */
export function SharedTooltip({ children }: { children: ReactNode }) {
  const [handle] = useState(() => BaseTooltip.createHandle<ReactNode>())
  return (
    <SharedTooltipContext value={handle}>
      {children}
      <SharedTooltipRoot handle={handle} />
    </SharedTooltipContext>
  )
}

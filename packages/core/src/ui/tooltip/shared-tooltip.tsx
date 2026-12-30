'use client'

import { type ReactNode, createContext, memo, use, useState } from 'react'

import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'

import { TooltipPopup, type TooltipPopupProps } from './tooltip-parts.js'

type SharedTooltipHandle = BaseTooltip.Handle<TooltipPopupProps>

const SharedTooltipContext = createContext<SharedTooltipHandle | null>(null)

/** The handle of the surrounding {@link SharedTooltip}, or null outside one. */
export function useSharedTooltip() {
  return use(SharedTooltipContext)
}

const renderPayload = ({
  payload,
}: {
  payload: TooltipPopupProps | undefined
}) => <TooltipPopup {...payload}>{payload?.children}</TooltipPopup>

const SharedTooltipRoot = memo(function SharedTooltipRoot({
  handle,
  disabled,
}: {
  handle: SharedTooltipHandle
  disabled: boolean
}) {
  return (
    <BaseTooltip.Root handle={handle} disabled={disabled}>
      {renderPayload}
    </BaseTooltip.Root>
  )
})

/**
 * One tooltip for all tooltip triggers inside, e.g. the rows of a long list:
 * each trigger passes its content along instead of mounting a tooltip of its own.
 */
export function SharedTooltip({
  children,
  disabled = false,
}: {
  children: ReactNode
  /** Shows none meanwhile, e.g. during a drag */
  disabled?: boolean
}) {
  const [handle] = useState(() => BaseTooltip.createHandle<TooltipPopupProps>())
  return (
    <SharedTooltipContext value={handle}>
      {children}
      <SharedTooltipRoot handle={handle} disabled={disabled} />
    </SharedTooltipContext>
  )
}

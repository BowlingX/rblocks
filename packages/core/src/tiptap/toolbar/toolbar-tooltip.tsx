'use client'

import type { ComponentProps } from 'react'

import {
  useBubbleMenuPortalProps,
  useBubbleMenuPositionerProps,
} from '#tiptap/bubble-menu/bubble-menu-element-context.jsx'
import { WithTooltip } from '#ui/tooltip'

type ToolbarTooltipProps = Omit<
  ComponentProps<typeof WithTooltip>,
  'portalProps' | 'positionerProps'
>

/** A toolbar tooltip rendered inside the bubble menu, so pointing at it keeps the menu open. */
export function ToolbarTooltip(props: ToolbarTooltipProps) {
  const portalProps = useBubbleMenuPortalProps()
  const positionerProps = useBubbleMenuPositionerProps()
  return (
    <WithTooltip
      {...props}
      portalProps={portalProps}
      positionerProps={positionerProps}
    />
  )
}

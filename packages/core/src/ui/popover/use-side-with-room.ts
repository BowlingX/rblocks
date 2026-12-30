import { type RefObject, useLayoutEffect, useState } from 'react'

/** Room below a trigger that fits most pages, so that a taller one opened later isn't squeezed. */
const PAGE_ROOM = 16 * 24

function sideWithRoom(trigger: HTMLElement) {
  const { top, bottom } = trigger.getBoundingClientRect()
  const below =
    (trigger.ownerDocument.defaultView ?? window).innerHeight - bottom
  return below >= PAGE_ROOM || below >= top ? 'bottom' : 'top'
}

/** The side of the trigger to open on, chosen anew each time the popover opens. */
export function useSideWithRoom(
  triggerRef: RefObject<HTMLElement | null>,
  open: boolean,
) {
  const [side, setSide] = useState<'bottom' | 'top'>('bottom')
  useLayoutEffect(() => {
    if (open && triggerRef.current) setSide(sideWithRoom(triggerRef.current))
  }, [open, triggerRef])
  return side
}

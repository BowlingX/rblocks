import { useEffect, useRef } from 'react'

import { guardNavigation } from './navigation-guard.js'

const blockAll = () => true

/** Cancels every navigation of the frame document so the portal mount node survives. */
export function useNavigationLock(
  mountNode: HTMLElement | null,
  onBlockedNavigation: (() => void) | undefined,
) {
  const callbackRef = useRef(onBlockedNavigation)
  useEffect(() => {
    callbackRef.current = onBlockedNavigation
  })

  useEffect(() => {
    const navigation = mountNode?.ownerDocument.defaultView?.navigation
    if (!navigation) return
    return guardNavigation(navigation, blockAll, () => callbackRef.current?.())
  }, [mountNode])
}

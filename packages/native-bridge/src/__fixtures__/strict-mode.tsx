import {
  type ComponentType,
  type ReactNode,
  StrictMode,
  useEffect,
  useState,
} from 'react'

function MountedLater({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return mounted ? children : null
}

/**
 * Renders the story in `StrictMode`, which mounts, cleans up and mounts its
 * effects again, as the Next dev server does. The story mounts after the
 * first commit, as React does this only for what mounts inside a `StrictMode`
 * that is in place already.
 */
export function inStrictMode(Story: ComponentType) {
  return (
    <StrictMode>
      <MountedLater>
        <Story />
      </MountedLater>
    </StrictMode>
  )
}

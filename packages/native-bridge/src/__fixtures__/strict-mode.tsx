import {
  type ComponentType,
  type ReactNode,
  StrictMode,
  useEffect,
  useState,
} from 'react'

function MountAfterFirstCommit({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return mounted ? children : null
}

export function inStrictMode(Story: ComponentType) {
  return (
    <StrictMode>
      <MountAfterFirstCommit>
        <Story />
      </MountAfterFirstCommit>
    </StrictMode>
  )
}

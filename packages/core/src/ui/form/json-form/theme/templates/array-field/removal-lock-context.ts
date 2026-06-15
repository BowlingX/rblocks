import { createContext, use } from 'react'

const ArrayRemovalLockedContext = createContext(false)

export function useArrayRemovalLocked() {
  return use(ArrayRemovalLockedContext)
}

export { ArrayRemovalLockedContext }

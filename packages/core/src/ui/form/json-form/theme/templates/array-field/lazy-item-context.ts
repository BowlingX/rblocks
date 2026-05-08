import { createContext, use } from 'react'

const LazyArrayItemContext = createContext(false)

export function useLazyArrayItem() {
  return use(LazyArrayItemContext)
}

export { LazyArrayItemContext }

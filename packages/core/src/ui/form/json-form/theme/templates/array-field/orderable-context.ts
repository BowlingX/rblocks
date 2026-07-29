import { createContext, use } from 'react'

const ArrayOrderableContext = createContext(true)

export function useArrayOrderable() {
  return use(ArrayOrderableContext)
}

export { ArrayOrderableContext }

import { createContext } from 'react'

/** Changes with the table state, columns and row options, so memoized rows and cells still re-render for them. */
export const RowRevisionContext = createContext<unknown>(null)

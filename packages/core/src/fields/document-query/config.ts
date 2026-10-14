/** What resolves a `documentQuery` field: the read and what editors may change per listed type. */
export interface DocumentListConfig {
  types: string[]
  fields: string[] | null
  expand: '$ancestors'[]
  resolve: string[]
  where: Record<string, unknown> | null
  orderBy: string | null
  direction: 'asc' | 'desc'
  first: number
  editable: {
    parent: boolean
    descendants: boolean
    direction: boolean
    firstMax: number | null
    types: Record<string, { where: string[]; orderBy: string[] }>
  }
}

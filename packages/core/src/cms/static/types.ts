export interface StaticNode {
  id: string
  type: string
  props: Record<string, unknown>
  slotName?: string
  symbolId?: string
  children: StaticNode[]
}

export interface StaticDocument {
  root: StaticNode[]
}

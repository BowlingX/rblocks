export interface StaticNode {
  id: string
  type: string
  props: Record<string, unknown>
  slotName?: string
  children: StaticNode[]
}

export interface StaticDocument {
  root: StaticNode[]
}

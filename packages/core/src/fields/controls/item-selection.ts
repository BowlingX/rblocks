export type Selection = string | string[] | null

export const selectedIds = (value: Selection) => [value ?? []].flat()

export interface ItemPickerProps {
  collection: string
  value: Selection
  multiple: boolean
  maxItems?: number
  onChange: (next: Selection) => void
  id: string
  disabled?: boolean
  readOnly?: boolean
  placeholder?: string
}

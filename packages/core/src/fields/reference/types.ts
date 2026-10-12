export interface ItemReferenceValue<TCollection extends string = string> {
  /** Marker that identifies item references inside content JSON, always `true` */
  $item: true
  /** `name` of the referenced item's collection */
  collection: TCollection
  /** Id of the referenced item */
  id: string
}

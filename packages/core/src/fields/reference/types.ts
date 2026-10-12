export declare const referencedCollection: unique symbol

/** Type-level marker of a field built with `reference`: the collection it points at. */
export interface ReferenceTo<TCollection> {
  readonly [referencedCollection]?: TCollection
}

export interface ItemReferenceValue<TCollection extends string = string> {
  /** Marker that identifies item references inside content JSON, always `true` */
  $item: true
  /** `name` of the referenced item's collection */
  collection: TCollection
  /** Id of the referenced item */
  id: string
}

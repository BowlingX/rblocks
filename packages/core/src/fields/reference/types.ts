export declare const referencedCollection: unique symbol

/** Type-level marker of the collection a `reference` field points at. */
export interface ReferenceTo<TCollection> {
  readonly [referencedCollection]?: TCollection
}

export interface ItemReferenceValue<TCollection extends string = string> {
  /** Marks item references inside content JSON. */
  $item: true
  collection: TCollection
  id: string
}

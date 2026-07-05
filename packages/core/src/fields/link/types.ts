export interface LinkFieldValue {
  /** Marker that identifies link values inside content JSON, always `true` */
  $link: true
  /** Stable id of the linked document */
  id: string
  /** Slug path of the linked document at selection time (no leading slash) */
  slugPath: string
}

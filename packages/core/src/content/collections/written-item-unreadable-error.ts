import type { CollectionWriteReceipt } from './types.js'

interface WrittenItemUnreadableOptions extends ErrorOptions {
  created?: boolean
}

/** A write was saved, but its item could not be read back, as with a token holding `content:write` alone; `receipt` names what was written. */
export class WrittenItemUnreadableError extends Error {
  readonly collection: string
  readonly receipt: CollectionWriteReceipt
  /** Whether an upsert added the item rather than patching one; undefined for other writes. */
  readonly created: boolean | undefined

  constructor(
    collection: string,
    receipt: CollectionWriteReceipt,
    { cause, created }: WrittenItemUnreadableOptions = {},
  ) {
    super(
      `Collection "${collection}": item ${receipt.id} was saved at revision ${receipt.revision} but could not be read back. Create the client with \`receipts: true\` when its token may not read.`,
      { cause },
    )
    this.name = 'WrittenItemUnreadableError'
    this.collection = collection
    this.receipt = receipt
    this.created = created
  }
}

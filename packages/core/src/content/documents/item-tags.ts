import { identifyingRead } from '../identifying-read.js'

const KEYS = new Set(['$id', '$slugPath'])

const BESIDE = new Set(['$type'])

/** Whether `read` names one page by `$id` or `$slugPath`, with at most `$type` besides. */
export const identifiesDocument = (read: { where?: object | null }) =>
  identifyingRead(read.where, KEYS, BESIDE)

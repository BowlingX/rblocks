import { identifyingRead } from '../identifying-read.js'

const KEYS = new Set(['$id', '$slugPath'])

const BESIDE = new Set(['$type'])

/** Whether `read` names one page: `where` holds `$id` or `$slugPath` as a string or `{ eq }`, and at most `$type` besides. */
export const identifiesDocument = (read: { where?: object | null }) =>
  identifyingRead(read.where, KEYS, BESIDE)

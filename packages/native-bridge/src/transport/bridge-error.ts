import type { BridgeErrorCode, BridgeErrorInfo, FormIssue } from '#protocol'

/** A failure the other side answered with, or one a handler throws to answer with. */
export class BridgeError extends Error {
  readonly code: BridgeErrorCode
  readonly issues: readonly FormIssue[] | undefined

  constructor({ code, message, issues }: BridgeErrorInfo) {
    super(message)
    this.name = 'BridgeError'
    this.code = code
    this.issues = issues
  }

  /** The error as an error envelope carries it. */
  toInfo(): BridgeErrorInfo {
    const { code, message, issues } = this
    return issues ? { code, message, issues: [...issues] } : { code, message }
  }
}

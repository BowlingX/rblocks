/** A deliberate, model-facing failure: its message is forwarded verbatim; other thrown errors are redacted. */
export class ToolError extends Error {}

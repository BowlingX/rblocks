/** Answers what the other side sent: a reply or error envelope for a request, null for an event. */
export type EnvelopeHandler = (envelope: unknown) => Promise<unknown>

/** One end of the channel between the page and the native app. */
export interface BridgeTransport {
  /** Sends an envelope and resolves with the other side's answer. */
  post(envelope: object): Promise<unknown>
  /** Takes what the other side sends, replacing an earlier handler; returns the function that stops. */
  listen(handler: EnvelopeHandler): () => void
}

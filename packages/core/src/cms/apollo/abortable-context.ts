/** Operation context that aborts the request with `signal`; deduplication is off so a rerun never joins an aborted request. */
export const abortableContext = (signal: AbortSignal) => ({
  fetchOptions: { signal },
  queryDeduplication: false,
})

/** Operation context that aborts the request with `signal`; deduplication would hand an aborted request to the next identical one, e.g. after a StrictMode effect rerun. */
export const abortableContext = (signal: AbortSignal) => ({
  fetchOptions: { signal },
  queryDeduplication: false,
})

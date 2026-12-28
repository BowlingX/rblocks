export function readLocalStorage(key: string) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeLocalStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {}
}

/** Saves a value in this browser and tells every reader, in this tab too. */
export function storeLocally(key: string, value: string) {
  writeLocalStorage(key, value)
  window.dispatchEvent(new StorageEvent('storage'))
}

/** Calls `onChange` as any tab stores a value; returns how to stop. */
export function subscribeToLocalStorage(onChange: () => void) {
  const controller = new AbortController()
  window.addEventListener('storage', onChange, { signal: controller.signal })
  return () => controller.abort()
}

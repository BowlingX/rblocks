export function encodeUpdateBase64(update: Uint8Array) {
  let binary = ''
  for (const byte of update) binary += String.fromCodePoint(byte)
  return btoa(binary)
}

export function decodeUpdateBase64(encoded: string) {
  return Uint8Array.from(atob(encoded), (char) => char.codePointAt(0)!)
}

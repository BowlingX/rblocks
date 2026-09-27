/** Keeps only `url` of a `{ url, redirect }` answer, so better-auth's redirect plugin leaves the page where it is. */
export function parseUrlWithoutRedirect(text: string) {
  try {
    return { url: (JSON.parse(text) as { url?: string }).url }
  } catch {
    return { url: undefined }
  }
}

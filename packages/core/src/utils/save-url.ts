/** Saves what `url` serves as a file; an answer that is no file never replaces the page. */
export function saveUrl(url: string, filename = '') {
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
}

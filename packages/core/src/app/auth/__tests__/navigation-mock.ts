import { vi } from 'vitest'

export function requestUrl(input: RequestInfo | URL) {
  return new URL(input instanceof Request ? input.url : String(input))
}

export function recordNavigations(search = '') {
  const navigations: string[] = []
  vi.spyOn(window, 'location', 'get').mockReturnValue({
    search,
    assign: (url: string) => navigations.push(url),
    get href() {
      return navigations.at(-1) ?? `http://localhost/${search}`
    },
    set href(url: string) {
      navigations.push(url)
    },
  } as unknown as Location)
  return navigations
}

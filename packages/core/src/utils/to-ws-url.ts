export function toWsUrl(httpUrl: string): string {
  if (httpUrl.startsWith('https:')) return httpUrl.replace(/^https:/u, 'wss:')
  if (httpUrl.startsWith('http:')) return httpUrl.replace(/^http:/u, 'ws:')
  if (typeof window === 'undefined') return httpUrl
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${window.location.host}${httpUrl}`
}

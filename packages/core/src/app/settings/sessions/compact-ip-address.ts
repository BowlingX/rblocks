/** Shortens the fully expanded IPv6 form the server stores, e.g. `2001:db8::`; IPv4 passes through, null when unknown. */
export function compactIpAddress(ip: string | null | undefined) {
  if (!ip?.includes(':')) return ip || null
  const url = `http://[${ip}]`
  if (!URL.canParse(url)) return ip
  const compact = new URL(url).hostname.slice(1, -1)
  return compact === '::' ? null : compact
}

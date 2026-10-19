let systemTimeZone: string | undefined

export function getSystemTimeZone() {
  systemTimeZone ??= Intl.DateTimeFormat().resolvedOptions().timeZone
  return systemTimeZone
}

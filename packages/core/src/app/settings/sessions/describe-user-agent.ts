import type Bowser from 'bowser'

import { type LucideIcon, Monitor, Smartphone, Tablet } from 'lucide-react'

type UserAgentParser = typeof Bowser

const DEVICE_ICONS: Partial<Record<string, LucideIcon>> = {
  mobile: Smartphone,
  tablet: Tablet,
}

let parser: Promise<UserAgentParser> | undefined

/** Loads the user agent parser once, outside the settings chunk; a failed load is retried on the next call. */
export function loadUserAgentParser() {
  parser ??= import('bowser')
    .then((module) => module.default)
    .catch((error: unknown) => {
      parser = undefined
      throw error
    })
  return parser
}

/** Browser, operating system and device icon of a stored user agent; just the icon without a parser. */
export function describeUserAgent(
  bowser: UserAgentParser | null,
  userAgent: string | null | undefined,
) {
  if (!bowser || !userAgent) return { Icon: Monitor }
  const { browser, os, platform } = bowser.parse(userAgent)
  return {
    browser: browser.name,
    os: os.name,
    Icon: DEVICE_ICONS[platform.type ?? ''] ?? Monitor,
  }
}

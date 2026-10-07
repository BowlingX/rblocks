import type Bowser from 'bowser'

import { type LucideIcon, Monitor, Smartphone, Tablet } from 'lucide-react'

type UserAgentParser = typeof Bowser

const DEVICE_ICONS: Partial<Record<string, LucideIcon>> = {
  mobile: Smartphone,
  tablet: Tablet,
}

let parser: Promise<UserAgentParser> | undefined

/** Loads the user agent parser once, outside the settings chunk. */
export function loadUserAgentParser() {
  parser ??= import('bowser').then((module) => module.default)
  return parser
}

/** Browser, operating system and device icon of a stored user agent. */
export function describeUserAgent(
  bowser: UserAgentParser,
  userAgent: string | null | undefined,
) {
  if (!userAgent) return { Icon: Monitor }
  const { browser, os, platform } = bowser.parse(userAgent)
  return {
    browser: browser.name,
    os: os.name,
    Icon: DEVICE_ICONS[platform.type ?? ''] ?? Monitor,
  }
}

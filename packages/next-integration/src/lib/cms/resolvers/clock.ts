import type { ExternalResolverRegistry } from '@rblocks/core/cms'
import { defineResolver } from '@rblocks/core/schema/cms'
import { type ClockData, clockInput } from './clock.input'

const TIMEZONE_OFFSETS: Record<string, number> = {
  'Europe/Berlin': 1,
  'Europe/London': 0,
  'America/New_York': -5,
  'Asia/Tokyo': 9,
  'Australia/Sydney': 11,
  UTC: 0,
}

export const clockResolver = defineResolver(clockInput, {
  resolve: async ({ timezone }) => {
    await new Promise((r) => setTimeout(r, 200))
    const offset = TIMEZONE_OFFSETS[timezone] ?? 0
    const now = new Date()
    const utc = now.getTime() + now.getTimezoneOffset() * 60_000
    const local = new Date(utc + offset * 3_600_000)
    return {
      time: local.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      timezone,
      offset,
    } satisfies ClockData
  },
})

export const clockResolvers: ExternalResolverRegistry = {
  [clockResolver.name]: clockResolver.adapter,
}

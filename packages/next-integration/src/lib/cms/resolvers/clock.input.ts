import { defineResolverInput, field } from '@rblocks/core/schema/cms'

export interface ClockData {
  time: string
  timezone: string
  offset: number
}

export const clockInput = defineResolverInput<ClockData>()({
  name: 'clock',
  input: { timezone: field.string({ label: 'Timezone' }) },
})

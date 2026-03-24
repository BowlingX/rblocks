import { defineResolverInput, field } from '@rblocks/core/schema'

export interface ClockData {
  time: string
  timezone: string
  offset: number
}

export const clockInput = defineResolverInput<ClockData>()({
  name: 'clock',
  input: field.object({
    timezone: field.string({ label: 'Timezone' }).default(''),
  }),
})

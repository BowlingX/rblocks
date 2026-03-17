import { defineResolverInput, field } from '@rblocks/core/schema'

export interface WeatherData {
  temperature: number
  condition: string
  humidity: number
  wind: number
  icon: string
}

export const weatherInput = defineResolverInput<WeatherData>()({
  name: 'weather',
  input: field.object({ city: field.string({ label: 'City' }).default('') }),
})

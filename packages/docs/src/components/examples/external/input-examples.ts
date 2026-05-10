// #region snippet
import { defineResolverInput, field } from '@rblocks/core/schema'

interface WeatherData {
  temperature: number
  condition: string
}

export const weatherInput = defineResolverInput<WeatherData>()({
  name: 'weather',
  input: field.object(
    { city: field.string({ label: 'City' }) },
    { label: 'Weather' },
  ),
})

export const weather = field.external(weatherInput)
// #endregion snippet

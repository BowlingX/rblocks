import { defineResolver, field } from '@/lib/schema/cms'
import { buildResolverRegistry } from '../external-data'

interface WeatherServices {
  fetch?: typeof fetch
}

export interface WeatherData {
  temperature: number
  condition: string
  humidity: number
  wind: number
  icon: string
}

const WEATHER_CODE_ICONS: Record<string, string> = {
  '113': '\u2600\uFE0F',
  '116': '\u26C5',
  '119': '\u2601\uFE0F',
  '122': '\u2601\uFE0F',
  '143': '\uD83C\uDF2B\uFE0F',
  '176': '\uD83C\uDF26\uFE0F',
  '179': '\uD83C\uDF28\uFE0F',
  '182': '\uD83C\uDF28\uFE0F',
  '185': '\uD83C\uDF28\uFE0F',
  '200': '\u26C8\uFE0F',
  '227': '\u2744\uFE0F',
  '230': '\u2744\uFE0F',
  '248': '\uD83C\uDF2B\uFE0F',
  '260': '\uD83C\uDF2B\uFE0F',
  '263': '\uD83C\uDF26\uFE0F',
  '266': '\uD83C\uDF27\uFE0F',
  '281': '\uD83C\uDF28\uFE0F',
  '284': '\uD83C\uDF28\uFE0F',
  '293': '\uD83C\uDF26\uFE0F',
  '296': '\uD83C\uDF27\uFE0F',
  '299': '\uD83C\uDF27\uFE0F',
  '302': '\uD83C\uDF27\uFE0F',
  '305': '\uD83C\uDF27\uFE0F',
  '308': '\uD83C\uDF27\uFE0F',
  '311': '\uD83C\uDF28\uFE0F',
  '314': '\uD83C\uDF28\uFE0F',
  '317': '\uD83C\uDF28\uFE0F',
  '320': '\uD83C\uDF28\uFE0F',
  '323': '\uD83C\uDF28\uFE0F',
  '326': '\uD83C\uDF28\uFE0F',
  '329': '\u2744\uFE0F',
  '332': '\u2744\uFE0F',
  '335': '\u2744\uFE0F',
  '338': '\u2744\uFE0F',
  '350': '\uD83C\uDF28\uFE0F',
  '353': '\uD83C\uDF26\uFE0F',
  '356': '\uD83C\uDF27\uFE0F',
  '359': '\uD83C\uDF27\uFE0F',
  '362': '\uD83C\uDF28\uFE0F',
  '365': '\uD83C\uDF28\uFE0F',
  '368': '\uD83C\uDF28\uFE0F',
  '371': '\uD83C\uDF28\uFE0F',
  '374': '\uD83C\uDF28\uFE0F',
  '377': '\uD83C\uDF28\uFE0F',
  '386': '\u26C8\uFE0F',
  '389': '\u26C8\uFE0F',
  '392': '\u26C8\uFE0F',
  '395': '\u26C8\uFE0F',
}

const _MOCK_WEATHER: Record<string, WeatherData> = {
  berlin: {
    temperature: 12,
    condition: 'Partly Cloudy',
    humidity: 68,
    wind: 15,
    icon: '\u26C5',
  },
  london: {
    temperature: 9,
    condition: 'Rainy',
    humidity: 85,
    wind: 22,
    icon: '\uD83C\uDF27\uFE0F',
  },
  tokyo: {
    temperature: 22,
    condition: 'Sunny',
    humidity: 45,
    wind: 8,
    icon: '\u2600\uFE0F',
  },
  'new york': {
    temperature: 18,
    condition: 'Clear',
    humidity: 55,
    wind: 12,
    icon: '\uD83C\uDF24\uFE0F',
  },
  paris: {
    temperature: 14,
    condition: 'Overcast',
    humidity: 72,
    wind: 18,
    icon: '\u2601\uFE0F',
  },
  sydney: {
    temperature: 26,
    condition: 'Sunny',
    humidity: 40,
    wind: 10,
    icon: '\u2600\uFE0F',
  },
  mumbai: {
    temperature: 32,
    condition: 'Humid',
    humidity: 90,
    wind: 6,
    icon: '\uD83C\uDF26\uFE0F',
  },
  reykjavik: {
    temperature: 2,
    condition: 'Snowy',
    humidity: 78,
    wind: 30,
    icon: '\u2744\uFE0F',
  },
}

function mapWeatherCode(code: string | undefined) {
  if (!code) return '\uD83C\uDF21\uFE0F'
  return WEATHER_CODE_ICONS[code] ?? '\uD83C\uDF21\uFE0F'
}

export const weatherResolver = defineResolver<
  { city: ReturnType<typeof field.string> },
  WeatherData,
  WeatherServices
>({
  name: 'weather',
  input: {
    city: field.string({ label: 'City' }),
  },
  resolve: async ({ city }, { services, signal }) => {
    const fetchFn = services.fetch ?? globalThis.fetch
    const res = await fetchFn(
      `https://wttr.in/${encodeURIComponent(city)}?format=j1`,
      { signal },
    )
    const json = await res.json()
    const current = json.current_condition?.[0]
    return {
      temperature: Number(current?.temp_C ?? 0),
      condition: current?.weatherDesc?.[0]?.value ?? 'Unknown',
      humidity: Number(current?.humidity ?? 0),
      wind: Number(current?.windspeedKmph ?? 0),
      icon: mapWeatherCode(current?.weatherCode),
    }
  },
})

export const exampleResolvers = buildResolverRegistry(weatherResolver)

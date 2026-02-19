import type {
  ExternalResolver,
  ExternalResolverRegistry,
} from '../external-data'

const MOCK_WEATHER: Record<
  string,
  {
    temperature: number
    condition: string
    humidity: number
    wind: number
    icon: string
  }
> = {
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

const DEFAULT_WEATHER = {
  temperature: 15,
  condition: 'Unknown',
  humidity: 50,
  wind: 10,
  icon: '\uD83C\uDF21\uFE0F',
}

const weatherResolver: ExternalResolver = async (inputs) => {
  await new Promise((resolve) => setTimeout(resolve, 800))

  return inputs.map((input) => {
    const city = String(input.input.city ?? '')
      .toLowerCase()
      .trim()
    const data = MOCK_WEATHER[city] ?? { ...DEFAULT_WEATHER }
    return { input: input.input, data }
  })
}

export const exampleResolvers: ExternalResolverRegistry = {
  weather: weatherResolver,
}

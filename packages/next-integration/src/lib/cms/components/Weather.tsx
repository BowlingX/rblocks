import type { WeatherProps } from '../schemas/weather.schema'

interface WeatherData {
  temperature: number
  condition: string
  humidity: number
  wind: number
  icon: string
}

interface ExternalInfo {
  status: 'loading' | 'resolved' | 'error'
  data: unknown
  error: unknown
  stale: boolean
}

export function Weather({ weather }: WeatherProps) {
  const external = (weather as Record<string, unknown>)?._external as
    | ExternalInfo
    | undefined
  const data = external?.data as WeatherData | undefined

  if (!external || external.status === 'loading') {
    return (
      <div className="mx-auto max-w-sm rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 p-8 text-white shadow-lg">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-32 rounded bg-white/20" />
          <div className="h-16 w-24 rounded bg-white/20" />
          <div className="h-4 w-48 rounded bg-white/20" />
        </div>
      </div>
    )
  }

  if (external.status === 'error') {
    return (
      <div className="mx-auto max-w-sm rounded-2xl bg-gradient-to-br from-red-500 to-red-700 p-8 text-white shadow-lg">
        <p className="text-lg font-medium">Could not load weather</p>
        <p className="mt-1 text-sm text-red-200">
          {external.error instanceof Error
            ? external.error.message
            : 'Something went wrong'}
        </p>
      </div>
    )
  }

  if (!data) return null

  return (
    <div className="mx-auto max-w-sm rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 p-8 text-white shadow-lg">
      {external.stale && (
        <span className="mb-2 inline-block rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-medium text-amber-200">
          Stale
        </span>
      )}
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-medium text-blue-100">{weather.city}</h3>
          <p className="mt-1 text-5xl font-bold tracking-tight">
            {data.temperature}°C
          </p>
          <p className="mt-2 text-lg text-blue-200">
            {data.icon} {data.condition}
          </p>
        </div>
      </div>
      <div className="mt-6 flex gap-6 border-t border-white/20 pt-4 text-sm text-blue-200">
        <span>Humidity: {data.humidity}%</span>
        <span>Wind: {data.wind} km/h</span>
      </div>
    </div>
  )
}

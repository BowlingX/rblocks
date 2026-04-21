import type { WeatherProps } from '../schemas/weather.schema'

import { RefetchWeather } from './RefetchWeather'

export function Weather({ weather, refetch }: WeatherProps) {
  if (weather.status === 'loading') {
    return (
      <div className="mx-auto max-w-sm rounded-2xl bg-linear-to-br from-blue-500 to-blue-700 p-8 text-white shadow-lg">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-32 rounded bg-white/20" />
          <div className="h-16 w-24 rounded bg-white/20" />
          <div className="h-4 w-48 rounded bg-white/20" />
        </div>
      </div>
    )
  }

  if (weather.status === 'error') {
    return (
      <div className="mx-auto max-w-sm rounded-2xl bg-linear-to-br from-red-500 to-red-700 p-8 text-white shadow-lg">
        <p className="text-lg font-medium">Could not load weather</p>
        <p className="mt-1 text-sm text-red-200">
          {weather.error instanceof Error
            ? weather.error.message
            : 'Something went wrong'}
        </p>
      </div>
    )
  }

  if (!weather.data) return null

  return (
    <RefetchWeather
      initialCity={weather.input.city}
      initialData={weather.data}
      refetch={refetch}
    />
  )
}

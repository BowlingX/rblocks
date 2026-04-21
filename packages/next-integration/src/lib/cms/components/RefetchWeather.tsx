'use client'

import { type MouseEvent, useCallback, useState, useTransition } from 'react'

import type { WeatherProps } from '../schemas/weather.schema'

type WeatherData = NonNullable<WeatherProps['weather']['data']>

const CITIES = ['Berlin', 'Tokyo', 'London', 'Sydney']

interface Props extends Pick<WeatherProps, 'refetch'> {
  initialCity: string
  initialData: WeatherData
}

export function RefetchWeather({ initialCity, initialData, refetch }: Props) {
  const [city, setCity] = useState(initialCity)
  const [data, setData] = useState(initialData)
  const [pending, startTransition] = useTransition()

  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const nextCity = event.currentTarget.dataset['city']
      if (!nextCity) return
      startTransition(async () => {
        const result = await refetch('weather', { city: nextCity })
        setCity(nextCity)
        setData(result)
      })
    },
    [refetch],
  )

  return (
    <div className="mx-auto max-w-sm rounded-2xl bg-linear-to-br from-blue-500 to-blue-700 p-8 text-white shadow-lg">
      <div className={pending ? 'opacity-50 transition-opacity' : ''}>
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-medium text-blue-100">{city}</h3>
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
      <div className="mt-4 flex gap-2">
        {CITIES.map((c) => (
          <button
            key={c}
            type="button"
            disabled={pending}
            data-city={c}
            className="rounded-lg bg-white/20 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-white/30 disabled:opacity-50"
            onClick={handleClick}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  )
}

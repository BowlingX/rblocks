import { CloudSun } from 'lucide-react'
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms'

export interface WeatherData {
  temperature: number
  condition: string
  humidity: number
  wind: number
  icon: string
}

export const weatherSchema = defineComponent({
  type: 'weather',
  treeIcon: <CloudSun />,
  props: field.object({
    weather: field.external<WeatherData>()('weather', {
      city: field.string({ label: 'City' }),
    }),
  }),
})

export type WeatherProps = PropsOf<typeof weatherSchema>

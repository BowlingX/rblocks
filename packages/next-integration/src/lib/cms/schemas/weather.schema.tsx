import { CloudSun } from 'lucide-react'
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms'
import { weatherInput } from '../resolvers/weather.input'

export const weatherSchema = defineComponent({
  type: 'weather',
  treeIcon: <CloudSun />,
  props: field.object({
    weather: field.external(weatherInput),
  }),
})

export type WeatherProps = PropsOf<typeof weatherSchema>

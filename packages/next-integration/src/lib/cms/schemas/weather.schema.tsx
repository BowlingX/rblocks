import { CloudSun } from 'lucide-react'
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms'
import { weatherResolver } from '../resolvers/weather'

export const weatherSchema = defineComponent({
  type: 'weather',
  treeIcon: <CloudSun />,
  props: field.object({
    weather: field.external(weatherResolver),
  }),
})

export type WeatherProps = PropsOf<typeof weatherSchema>

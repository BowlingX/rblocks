import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { CloudSun } from 'lucide-react'

import { weatherInput } from '../resolvers/weather.input'

export const weatherSchema = defineComponent({
  type: 'weather',
  displayLabel: 'Weather',
  treeIcon: <CloudSun />,
  props: field.object({
    weather: field.external(weatherInput),
  }),
})

export type WeatherProps = PropsOf<typeof weatherSchema>

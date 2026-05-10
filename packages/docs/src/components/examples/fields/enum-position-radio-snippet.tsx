import { field } from '@rblocks/core/schema'
import { TextAlignCenter, TextAlignEnd, TextAlignStart } from 'lucide-react'

export const positionRadio = field
  .enum({
    label: 'Position',
    widget: 'radio',
    options: [
      {
        value: 'start',
        label: <TextAlignStart key="start" aria-label="small" />,
      },
      {
        value: 'center',
        label: <TextAlignCenter key="center" aria-label="center" />,
      },
      {
        value: 'end',
        label: <TextAlignEnd key="end" aria-label="end" />,
      },
    ],
  })
  .default('start')

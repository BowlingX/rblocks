import { createCustomField, field } from '@rblocks/core/schema'

import { customControls } from '#components/examples/custom-fields/star-rating-control-snippet.jsx'

const customField = createCustomField<typeof customControls>()

export const ratingSchema = field.object({
  rating: customField(field.number(), {
    label: 'Rating',
    control: { name: 'starRating' },
  }),
})

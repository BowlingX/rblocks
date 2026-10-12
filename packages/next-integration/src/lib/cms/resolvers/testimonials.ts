import { defineResolver } from '@rblocks/core/schema'

import { fetchTestimonials } from '@/lib/mock-api/testimonials'

import { testimonialsInput } from '../schemas/testimonials.schema'

export const testimonialsResolver = defineResolver(testimonialsInput, {
  load: async (inputs) => {
    const pool = await fetchTestimonials(
      Math.max(...inputs.map(({ count }) => count)),
    )
    return inputs.map(({ count }) => pool.slice(0, count))
  },
})

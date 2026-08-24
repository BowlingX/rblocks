import { defineResolver } from '@rblocks/core/schema'

import { fetchTestimonials } from '@/lib/mock-api/testimonials'

import { testimonialsInput } from '../schemas/testimonials.schema'

export const testimonialsResolver = defineResolver(testimonialsInput, {
  resolve: ({ count }) => fetchTestimonials(count),
})

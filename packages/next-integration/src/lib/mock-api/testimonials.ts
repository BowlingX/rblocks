import type { Testimonial } from '@/lib/cms/schemas/testimonials.schema'

const LATENCY_MS = 400

const POOL: Testimonial[] = [
  {
    id: 't1',
    quote:
      'We have wintered in the Maldives and summered on the Côte d’Azur. Nothing has held us like Oia from that terrace.',
    who: 'Charlotte & James W. · London',
    stay: 'Adonis Caldera Suites · June 2026',
  },
  {
    id: 't2',
    quote:
      'The concierge remembered our daughter’s name from a phone call three months earlier. That is the whole review.',
    who: 'Familie Brandt · Hamburg',
    stay: 'Adonis Elounda Bay · May 2026',
  },
  {
    id: 't3',
    quote:
      'Dinner arrived exactly as the sun did its work over Psarou. I extended my stay twice and regret neither.',
    who: 'Sofia M. · Milan',
    stay: 'Adonis Blue · September 2025',
  },
  {
    id: 't4',
    quote:
      'Twenty minutes from the airport and the city simply stopped. We swam before the luggage reached the room.',
    who: 'Nikos & Eleni P. · Athens',
    stay: 'Adonis Riviera · April 2026',
  },
  {
    id: 't5',
    quote:
      'A Venetian house that has kept its manners. Breakfast under the loggia is worth the flight alone.',
    who: 'Margaret H. · Edinburgh',
    stay: 'Adonis Palazzo · October 2025',
  },
  {
    id: 't6',
    quote:
      'We booked three nights and stayed nine. The bay does that to people, and so does the kitchen.',
    who: 'Thomas & Ingrid K. · Vienna',
    stay: 'Adonis Elounda Bay · July 2025',
  },
]

export async function fetchTestimonials(count: number): Promise<Testimonial[]> {
  await new Promise((done) => setTimeout(done, LATENCY_MS))
  return POOL.slice(0, Math.max(Math.trunc(count) || 1, 1))
}

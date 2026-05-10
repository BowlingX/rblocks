import { field } from '@rblocks/core/schema'

export const address = field.object({
  street: field.string({ label: 'Street' }),
  city: field.string({ label: 'City' }),
  zip: field.string({ label: 'ZIP Code' }),
  coordinates: field.object(
    {
      lat: field.number({ label: 'Latitude' }),
      lng: field.number({ label: 'Longitude' }),
    },
    { label: 'Coordinates', description: 'This is a description' },
  ),
})

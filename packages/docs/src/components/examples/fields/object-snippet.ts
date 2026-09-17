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
    {
      label: 'Coordinates',
      descriptionVariant: 'info',
      description: 'This is a informative description.',
    },
  ),
  more: field.object(
    {
      info: field.string({ label: 'Info' }),
    },
    {
      label: 'More information',
      description: 'This is the default description look.',
    },
  ),
  warning: field.object(
    {
      info: field.string({ label: 'Info' }),
    },
    {
      label: 'Another section',
      descriptionVariant: 'warning',
      widget: 'collapsed',
      description: 'This is a warning! Beware of the edits below.',
    },
  ),
})

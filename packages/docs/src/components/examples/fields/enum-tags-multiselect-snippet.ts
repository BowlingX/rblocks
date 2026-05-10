import { field } from '@rblocks/core/schema'

export const tagsMultiselect = field
  .array(
    field.enum({
      widget: 'combobox',
      options: [
        { value: 'tag1', label: 'Tag 1' },
        { value: 'tag2', label: 'Tag 2' },
        { value: 'tag3', label: 'Tag 3' },
      ],
    }),
    {
      uniqueItems: true,
      placeholder: 'Pick some tags',
      description: 'A description',
      label: 'Tags',
    },
  )
  .default(['tag1'])

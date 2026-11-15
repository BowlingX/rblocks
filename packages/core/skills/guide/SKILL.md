---
name: guide
description: Introduction of rblocks and documentation references
metadata:
  author: David Heidrich
license: Mozilla Public License Version 2.0
---

rblocks is a schema first, real-time collaborative CMS framework for react.

It works by defining your content and component model with `zod` schemas.
rblocks generates TypeScript types, runtime validation and a visual editor from that single definitions.

## Schema Example

```ts
import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'

export const heroSchema = defineComponent({
  type: 'hero',

  props: field.object({
    headline: field.richtext({
      label: 'Headline',
      singleBlock: { tag: 'heading' },
    }),
    subtitle: field.string({ label: 'Subtitle' }),
    background: field.enum({
      label: 'Background',
      options: ['light', 'dark', 'gradient'],
    }),
  }),
})

export type HeroProps = PropsOf<typeof heroSchema>
```

Use the [official documentation](https://bowlingx.github.io/rblocks/llms.txt) to fetch details about supported fields,
example schemas, MCP server connection during development and more.

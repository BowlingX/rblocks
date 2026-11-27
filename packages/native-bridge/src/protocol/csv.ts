import * as z from 'zod'

import { defineMessages, request } from './catalog.js'
import { formIssueSchema } from './inspector.js'
import {
  idSchema,
  jsonObjectSchema,
  nonNegativeIntSchema,
} from './primitives.js'
import { described, named } from './registry.js'

const collectionSchema = described(
  z.string().min(1),
  'A collection site.describe lists; another is not_found.',
)

const csvReadingSchema = named(
  'CsvReading',
  z.strictObject({
    columns: described(
      z.array(z.string()),
      'The header: field keys, nested as seo.slug.',
    ),
    delimiter: z.enum([',', ';', '\t']),
    row: described(
      nonNegativeIntSchema,
      'The data rows read so far; the next is row + 1.',
    ),
  }),
  'Where a file is read up to; native sends it back with the next part.',
)

const csvItemSchema = named(
  'CsvItem',
  z.strictObject({
    id: idSchema,
    createdAt: z.string(),
    updatedAt: z.string(),
    data: jsonObjectSchema,
  }),
)

export const csvNativeMessages = defineMessages({
  'csv.read': request(
    "Reads a part of a CSV file into a collection's items as the web's import does: empty cells take defaults, lists split on |, references take item ids, $ columns are ignored.",
    z.strictObject({
      collection: collectionSchema,
      text: described(
        z.string(),
        'The rest the last reply answered, then the next part of the file.',
      ),
      reading: described(
        csvReadingSchema.nullable(),
        'What the last reply answered; null for the first part.',
      ),
      last: described(z.boolean(), 'The text ends the file.'),
    }),
    z.strictObject({
      items: described(
        z.array(
          z.strictObject({
            row: z.number().int().positive(),
            data: jsonObjectSchema,
          }),
        ),
        'Parsed values of the valid rows, by data row counting from 1 below the header.',
      ),
      invalid: z.array(
        z.strictObject({
          row: z.number().int().positive(),
          issues: z.array(formIssueSchema),
        }),
      ),
      rest: described(
        z.string(),
        'An unfinished record, which goes before the next part.',
      ),
      reading: described(
        csvReadingSchema.nullable(),
        'Null while the header has not ended.',
      ),
      unknownColumns: described(
        z.array(z.string()),
        'Header columns naming no field, whose cells are ignored; only in the reply that read the header.',
      ),
    }),
  ),
  'csv.write': request(
    'Writes items as CSV lines in the shape csv.read reads back. A text cell that starts like a spreadsheet formula gets a leading quote.',
    z.strictObject({
      collection: collectionSchema,
      items: z.array(csvItemSchema),
      header: described(
        z.boolean(),
        "Starts with the header line; only the file's first part does.",
      ),
      richtext: described(
        z.enum(['json', 'text']),
        'Rich text as JSON, which imports back unchanged, or as its plain text.',
      ),
    }),
    z.strictObject({ text: z.string() }),
  ),
})

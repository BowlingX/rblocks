/** The shape every tree enforces: `slug ~ '^[a-z0-9](?:[a-z0-9._~\-]*[a-z0-9])?$'`. */
export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9._~-]*[a-z0-9])?$/u

export const SLUG_DESCRIPTION =
  'URL-friendly identifier, unique among siblings. Lowercase alphanumerics plus . _ ~ -, starting and ending alphanumeric.'

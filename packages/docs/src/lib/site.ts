export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

export const storybookUrl =
  process.env.NODE_ENV === 'development'
    ? 'http://localhost:6007'
    : `${basePath}/storybook/`

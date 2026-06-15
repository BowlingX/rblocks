import type { CSSProperties } from 'react'

import type { FontProps } from 'react-email'

export const fontFamily =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'

export const fontPrimary = '-apple-system'

export const fontFallback: FontProps['fallbackFontFamily'] = [
  'Helvetica',
  'Arial',
  'sans-serif',
]

export const body: CSSProperties = {
  backgroundColor: '#f5f5f5',
  fontFamily,
  margin: 0,
  padding: '24px 0',
}

export const container: CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '8px',
  margin: '0 auto',
  maxWidth: '480px',
  padding: '32px',
}

export const heading: CSSProperties = {
  fontSize: '18px',
  fontWeight: 600,
  margin: '0 0 16px',
}

export const text: CSSProperties = {
  color: '#333333',
  fontSize: '14px',
  lineHeight: '22px',
  margin: '0 0 16px',
}

export const button: CSSProperties = {
  backgroundColor: '#171717',
  borderRadius: '6px',
  color: '#ffffff',
  display: 'inline-block',
  fontSize: '14px',
  fontWeight: 600,
  padding: '10px 20px',
  textDecoration: 'none',
}

export const footer: CSSProperties = {
  color: '#8a8a8a',
  fontSize: '12px',
  lineHeight: '18px',
  margin: '16px 0 0',
}

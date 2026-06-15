import type { ReactNode } from 'react'

export const defaultRichTextElements = {
  strong: (chunks: ReactNode) => <strong>{chunks}</strong>,
  b: (chunks: ReactNode) => <b>{chunks}</b>,
  br: () => <br />,
}

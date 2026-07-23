export function inline(text: string) {
  return {
    type: 'doc',
    content: [{ type: 'inlineSpan', content: [{ type: 'text', text }] }],
  }
}

export function heading(text: string, level = 1) {
  return {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level }, content: [{ type: 'text', text }] },
    ],
  }
}

export function paragraph(text: string) {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  }
}

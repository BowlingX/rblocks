export function linkedParagraph(attrs: Record<string, unknown>) {
  return {
    type: 'paragraph',
    content: [{ type: 'text', text: 'x', marks: [{ type: 'link', attrs }] }],
  }
}

export function linkedDoc(attrs: Record<string, unknown>) {
  return { type: 'doc', content: [linkedParagraph(attrs)] }
}

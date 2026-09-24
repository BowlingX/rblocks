interface HomepageCandidate {
  nodeType: string
  slug?: string | null
  parentId?: string | null
}

/** The root page with an empty slug that serves `/`. */
export function isHomepage(node: HomepageCandidate) {
  return node.nodeType === 'document' && node.slug === '' && !node.parentId
}

export const hasHomepage = (nodes: readonly HomepageCandidate[]) =>
  nodes.some((node) => isHomepage(node))

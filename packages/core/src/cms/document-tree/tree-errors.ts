export class SlugConflictError extends Error {
  constructor(public readonly slug: string) {
    super(
      `A document with slug "${slug}" already exists at this level. Folders don't create separate namespaces — only documents do.`,
    )
    this.name = 'SlugConflictError'
  }
}

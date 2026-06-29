export class SlugConflictError extends Error {
  constructor(
    public readonly slug: string,
    message?: string,
  ) {
    super(message ?? `A node with slug "${slug}" already exists at this level.`)
    this.name = 'SlugConflictError'
  }
}

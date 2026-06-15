export class FolderNameConflictError extends Error {
  constructor(public readonly name: string) {
    super(`A folder named "${name}" already exists at this level.`)
    this.name = 'FolderNameConflictError'
  }
}

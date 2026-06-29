export class FolderNameConflictError extends Error {
  constructor(public readonly folderName: string) {
    super(`A folder named "${folderName}" already exists at this level.`)
    this.name = 'FolderNameConflictError'
  }
}

/** The preview token or sealed session is missing, invalid or expired. */
export class PreviewAccessError extends Error {
  constructor() {
    super(
      'Preview access has expired or is no longer permitted. Open preview again from the editor.',
    )
    this.name = 'PreviewAccessError'
  }
}

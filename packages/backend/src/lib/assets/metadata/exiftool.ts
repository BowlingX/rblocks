import { ExifTool } from 'exiftool-vendored'

let instance: ExifTool | undefined

export function getExiftool(): ExifTool {
  instance ??= new ExifTool()
  return instance
}

export async function shutdownExiftool(): Promise<void> {
  const current = instance
  instance = undefined
  await current?.[Symbol.asyncDispose]()
}

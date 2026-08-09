import { ExifTool } from 'exiftool-vendored'

let instance: ExifTool | undefined

export function getExiftool() {
  instance ??= new ExifTool()
  return instance
}

export async function shutdownExiftool() {
  const current = instance
  instance = undefined
  await current?.[Symbol.asyncDispose]()
}

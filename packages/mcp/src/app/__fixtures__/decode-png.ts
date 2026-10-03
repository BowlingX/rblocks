export async function decodePng(data: string) {
  const response = await fetch(`data:image/png;base64,${data}`)
  return createImageBitmap(await response.blob())
}

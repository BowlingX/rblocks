import { verifyPreviewNonce } from './tools/render/nonce.js'

/** Mount at `MCP_APP_VERIFY_PATH`: answers the preview app's nonce check without authentication. */
export function createMcpAppVerifyHandler(secret: string) {
  return (request: Request) => {
    const nonce = new URL(request.url).searchParams.get('n') ?? ''
    return new Response(null, {
      status: verifyPreviewNonce(secret, nonce) ? 204 : 403,
      headers: { 'cache-control': 'no-store' },
    })
  }
}

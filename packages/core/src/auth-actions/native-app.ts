/** The public OAuth client `rblocks provision` registers for the native rblocks editor, unless the site names another. */
export const NATIVE_APP_CLIENT_ID = 'dev.rblocks.editor'

/** Where the built-in native client receives its authorization code; `ASWebAuthenticationSession` catches the scheme itself. */
export const NATIVE_APP_REDIRECT_URI = 'dev.rblocks.editor:/oauth/callback'

/** better-auth route that answers the redirect URI and scopes of a native app client with session handoff, for the discovery document. */
export const NATIVE_APP_CLIENT_PATH = '/native-app/client'

/** better-auth route the native editor posts its access token to for a single-use handoff code. */
export const NATIVE_HANDOFF_MINT_PATH = '/native-handoff/mint'

/** better-auth route the web view opens with that code in `NATIVE_HANDOFF_CODE_HEADER`; it sets the session cookie and redirects into the site. */
export const NATIVE_HANDOFF_REDEEM_PATH = '/native-handoff/redeem'

/** Request header that carries the code to the redeem route; a link cannot set it, so only the app's own load redeems. */
export const NATIVE_HANDOFF_CODE_HEADER = 'x-rblocks-handoff-code'

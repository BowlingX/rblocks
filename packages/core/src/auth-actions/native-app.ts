/** The public OAuth client every instance provisions for the native rblocks editor. */
export const NATIVE_APP_CLIENT_ID = 'dev.rblocks.editor'

/** Where the native editor receives its authorization code; `ASWebAuthenticationSession` catches the scheme itself. */
export const NATIVE_APP_REDIRECT_URI = 'dev.rblocks.editor:/oauth/callback'

/** better-auth route the native editor posts its access token to for a single-use handoff code. */
export const NATIVE_HANDOFF_MINT_PATH = '/native-handoff/mint'

/** better-auth route the web view opens with that code in `NATIVE_HANDOFF_CODE_HEADER`; it sets the session cookie and redirects into the site. */
export const NATIVE_HANDOFF_REDEEM_PATH = '/native-handoff/redeem'

/** Request header that carries the code to the redeem route; a link cannot set it, so only the app's own load redeems. */
export const NATIVE_HANDOFF_CODE_HEADER = 'x-rblocks-handoff-code'

/** The public OAuth client every instance provisions for the native rblocks editor. */
export const NATIVE_APP_CLIENT_ID = 'dev.rblocks.editor'

/** Where the native editor receives its authorization code; `ASWebAuthenticationSession` catches the scheme itself. */
export const NATIVE_APP_REDIRECT_URI = 'dev.rblocks.editor:/oauth/callback'

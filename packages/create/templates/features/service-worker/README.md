## Editor service worker

`{{PM_RUN}} build` also compiles `src/sw.ts` into `public/sw.js` with serwist and precaches the editor manifest and icons from `public/rblocks/editor/`. `BLOCKS_EDITOR_SW` in `.env` controls registration: `production` registers the worker in production builds, `on` also during `{{PM_RUN}} dev`, and `off` removes an existing registration.

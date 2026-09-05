## Editor service worker

`{{PM_RUN}} build` also runs `serwist build`, which compiles `src/sw.ts` into `public/sw.js` and precaches `public/rblocks/editor/**` (the web app manifest and icons). `BLOCKS_EDITOR_SW=production` in `.env` registers the worker in production builds; set it to `on` to register it during `{{PM_RUN}} dev` as well, or to `off` to remove an existing registration. The worker keeps the editor shell and its static assets available offline and lets browsers install the editor as an app.

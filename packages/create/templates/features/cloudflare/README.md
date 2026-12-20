## Cloudflare CDN

[Cloudflare](https://www.cloudflare.com) can serve the site's pages and images from its own servers, so most visitors never reach yours. The site tags every page it renders with what the page shows, such as its document, symbols and collections. When an editor publishes, the site re-renders what changed and tells Cloudflare to drop exactly those pages. Editors who preview drafts always reach the site. A page that has no tags, or might show something stale, is never stored. Cloudflare's free plan is enough.

You need the domain in Cloudflare (Add a domain, then switch its nameservers to the ones Cloudflare shows) and two API tokens from [your profile](https://dash.cloudflare.com/profile/api-tokens):

- One for setting up, with Zone Read, DNS Edit, Cache Rules Edit and Config Rules Edit for the domain. It is not stored.
- One for the site, with only Cache Purge for the domain. Set it as `BLOCKS_CLOUDFLARE_API_TOKEN` in `.env.docker`.

Then:

```sh
CLOUDFLARE_API_TOKEN=<setup token> {{PM_RUN}} cdn:setup <address of the server>
```

It points `www`, `media` and the domain itself at the server through Cloudflare, and `cms` directly, replacing other A, AAAA and CNAME records of these names. The backend stays out of Cloudflare, so large uploads and the editor's live connection are unaffected. It adds cache rules for the site and the images, sets `BLOCKS_CDN` and `BLOCKS_CLOUDFLARE_ZONE_ID` in `.env.docker`, and makes Cloudflare check the server's certificate on the site's hosts. Without an address, it leaves DNS to you. Run `server:setup` and deploy again afterwards.

The site clears Cloudflare's copy of every page when it starts and again two minutes later, so a new release never mixes with pages from the old one. To leave Cloudflare, set `BLOCKS_CDN=off`, deploy, and switch the DNS records to DNS only.

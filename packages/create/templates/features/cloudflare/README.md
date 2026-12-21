## Cloudflare CDN

[Cloudflare](https://www.cloudflare.com) can serve the site's pages and images from its own servers, so most visitors never reach yours. The site tags every page it renders with what the page shows, such as its document, symbols and collections. When an editor publishes, the site re-renders what changed and tells Cloudflare to drop exactly those pages. Editors who preview drafts always reach the site. A page that has no tags, or might show something stale, is never stored. Cloudflare's free plan is enough.

You need the domain in Cloudflare (Add a domain, then switch its nameservers to the ones Cloudflare shows) and two API tokens from [your profile](https://dash.cloudflare.com/profile/api-tokens):

- One for setting up, with Zone Read, DNS Edit, Cache Rules Edit and Config Rules Edit for the domain, and Cloudflare Tunnel Edit for the account. It is not stored.
- One for the site, with only Cache Purge for the domain. Set it as `BLOCKS_CLOUDFLARE_API_TOKEN` in `.env.docker`.

`SITE_DOMAIN`, `CMS_DOMAIN` and `MEDIA_DOMAIN` must be one level below the domain in Cloudflare, like the defaults, since its free certificate covers no deeper names. Then:

1. Create the tunnel and the cache rules:

   ```sh
   CLOUDFLARE_API_TOKEN=<setup token> {{PM_RUN}} cdn:setup
   ```

2. Run `server:setup` and deploy. The server connects to the tunnel and still answers at its address.
3. Run `cdn:setup` again. It points the domains at the tunnel, replacing their other A, AAAA and CNAME records, and sets `INGRESS=tunnel` in `.env.docker`.
4. Run `server:setup` and deploy again. The server closes its web ports; every request, the backend's included, comes through Cloudflare.

The site clears Cloudflare's copy of every page when it starts and again two minutes later, so a new release never mixes with pages from the old one. To leave Cloudflare, set `INGRESS=public` and `BLOCKS_CDN=off`, run `server:setup` and deploy, then point the domains at the server's address, DNS only, and delete `compose.cloudflare.yaml`.

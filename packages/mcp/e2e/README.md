# MCP end-to-end scenario

`hotel-site.prompt.md` is a scripted exercise for the Blocks MCP server, meant to
be pasted into a _fresh_ session of any connected agent (Claude Desktop, Claude
Code, ChatGPT, MCP Inspector). It builds a small hotel site and, in doing so,
touches every tool the server exposes.

It is a manual test, not an automated one: the value is in an agent driving the
tools the way a real one would — discovering ids rather than being handed them,
and reporting what it could not do.

## Running it

1. Connect the agent to the MCP endpoint and make sure the token carries
   `content:read`, `content:write`, `asset:read` and `asset:write`. Without the
   write scopes most of the run is skipped rather than failed.
2. Start a **new** session, paste the whole of `hotel-site.prompt.md`, and let it
   run. It expects to work unattended.
3. Read the report it prints at the end, then open the editor and check the
   Assertions column against what you see.

## What it will leave behind

Roughly ten documents, one symbol, one template, a handful of folders in both the
page and asset trees, and about eight uploaded assets. Nothing is published — the
tools cannot publish — so the live site is untouched, but the draft publish queue
will hold the tree operations the run generated.

Point it at a scratch instance. The last phase deletes what it made, but a run
that fails midway will not get there.

## Fixtures

The image URLs are Unsplash CDN links and the video is Pexels; all were verified
to return `200` on 2026-07-29. Unsplash hosts no video, which is why the one
video comes from elsewhere. If a URL has since gone, the prompt tells the agent
to report it rather than quietly substitute another — a dead fixture is a
finding about the prompt, not about the server.

# Changelog

## [0.48.2] - 2027-01-01

### 🐛 Bug Fixes

- *(core)* A required color cleared while the popup is open is reported on blur
## [0.48.1] - 2026-12-31

### 🐛 Bug Fixes

- *(tiptap)* With several cells selected a block goes below the table
- *(tiptap)* A selected image has one outline
- *(tiptap)* A block added from a table cell goes into the cell

### 🚜 Refactor

- *(tiptap)* Blocks go into the nodes the schema isolates
## [0.48.0] - 2026-12-30

### 🚀 Features

- *(mcp)* Agents see a field's table colors and a full table to copy, and uneven tables are refused
- *(tiptap)* The floating toolbar has the table's menu
- *(canvas)* A sideways gesture over a wide table scrolls the table
- *(ui)* Rich text fields open in a large editor with a standing toolbar
- *(editor)* A + beside a block on the canvas adds one after it
- *(tiptap)* Tables have handles, bars and menus on the canvas and in forms
- *(tiptap)* The slash menu offers every block a field takes
- *(native-bridge)* What the page draws around edited content has native's accent color
- *(core)* Rich text fields take tables, and blocks can be added beside others

### 🐛 Bug Fixes

- *(cms)* The asset gallery names its preview column for screen readers
- *(tiptap)* The tooltip for adding columns points at its bar, and opens off the table on right-to-left sites
- *(tiptap)* The block picker stays on the side it opened on
- *(tiptap)* The toolbar and menus over rich text stay at their text while tables and pages scroll, and open while others edit
- *(tiptap)* Table controls wait until the editor is mounted
- *(tiptap)* Others' carets show their name in the large editor, and stand in the text of a selected cell
- *(tiptap)* A wide table scrolls by itself in the large editor
- *(canvas)* A wide table's scroll ends with its gesture, and the menus and handles follow it
- *(tiptap)* Safari makes no text in pictures selectable while editing
- *(cms)* Long words break in published rich text as they do in the editor
- *(tiptap)* A table's column widths hold under the site's own typography
- *(ui)* A press in the page's frame closes an open popover
- *(tiptap)* A click into the text on the canvas closes the block picker
- *(tiptap)* Lists, quotes, code, highlights, dividers and captions are styled in forms and the large editor, in light and dark
- *(tiptap)* Table drags and menus hold on as the table changes, and blocks land beside the one clicked
- *(core)* Leaving a text with table cells selected puts the caret back into text
- *(tiptap)* Images from the slash menu land like those from the +, and the table size is a page of the picker
- *(tiptap)* Table menus keep their table while others edit above it, and the block picker its place at every zoom
- *(editor)* The block picker hides while the canvas moves
- *(editor)* A breakpoint's popover hides while the canvas moves
- *(tiptap)* Table menus and the block picker stay where they opened while they close
- *(ui)* A popover's arrow keeps clear of the rounded corners
- *(editor)* The canvas of a right-to-left site runs from right to left
- *(tiptap)* Return in a single block field keeps the text after the caret on iOS and Android
- *(tiptap)* A caret at the end of right-to-left text has a place in Safari and the native app
- *(core)* Text in a canvas frame keeps its size on an iPhone, which enlarged paragraphs until they were edited
- *(core)* A canvas frame has no border of the browser's, which moved everything measured in it

### 🚜 Refactor

- Code in rich text editors takes its size from one token
- *(tiptap)* Rich text styles nest what they say about nested content
- *(tiptap)* Table controls, the large editor and the rich text field in smaller parts
- *(tiptap)* The slash menu's placement names its type for the library build
- Table margins of the example site in one place, and simpler list and gesture code
- *(tiptap)* Table commands are a plain type in core

### 📚 Documentation

- *(tiptap)* Shorter comments on Return in a single block
- *(tiptap)* Shorter comments on the caret's place
- Shorter comments on the frames' text size and the editor page
## [0.47.1] - 2026-12-29

### 🐛 Bug Fixes

- Subscriptions keep delivering events after a minute, and recover from a failed one (#434)
## [0.47.0] - 2026-12-28

### 🚀 Features

- *(core)* A breakpoint goes by the device its width belongs to
- *(core)* A breakpoint's width is a number or a device's from a list
- *(core)* A drag on its edge resizes a breakpoint on the canvas
- *(core)* Breakpoints on the canvas can be added, resized and removed
- *(native-bridge)* The canvas shows the frames native configures

### 🐛 Bug Fixes

- *(core)* A variant's popover opens beside the settings
- *(backend)* The native app reads the email address again
- *(core)* A cancelled edge drag keeps the width that shows
- *(core)* The labels above the frames stay while a frame changes
- *(core)* A frame follows its content's height while its width changes

### 🚜 Refactor

- *(core)* Forms share one handler for their values
- *(core)* The sign-in forms share one submit hook
- *(core)* Shorter tree and preview stores, collection mutations and asset facts
- *(core)* The editor's long hooks and store parts are split by what they do
- *(core)* A popover's title row and the folder header share one row class
- *(core)* The reset sizes text in em, and two corners take the radius token
- *(core)* Overlays measure the canvas frames through one hook

### ⚙️ Miscellaneous Tasks

- Resolve fallow's css selector findings
## [0.46.3] - 2026-12-27

### 🐛 Bug Fixes

- *(core)* The props derived from a schema no longer end in `& object`
## [0.46.2] - 2026-12-27

### 🐛 Bug Fixes

- *(core)* A page opens no rooms for symbols it no longer references
## [0.46.1] - 2026-12-26

### 🐛 Bug Fixes

- *(core)* #215, a symbol takes along what others change while it is created (#429)
## [0.46.0] - 2026-12-26

### 🚀 Features

- *(native-bridge)* The app unlinks a symbol with symbol.unlink
- *(native-bridge)* The app turns a component into a symbol with symbol.extract and symbol.place
- *(core)* The logo's r is the mark, and "blocks" takes the mark's colour
- *(core)* The logo's words read "reactive blocks"

### 🐛 Bug Fixes

- *(core)* The symbol that replaces a component is an undo step of its own on the web too

### 📚 Documentation

- The READMEs, the docs and the docs site call the product reactive blocks
- *(core)* The logo may be used and redistributed unmodified as part of rblocks
- *(core)* The logo's sources carry their own copyright, outside the open source license
## [0.45.0] - 2026-12-25

### 🚀 Features

- *(editor)* Symbols stand out in the outline, and the native app learns which nodes show one
- *(forms)* Tree selects are dropdowns inside a popover too, as tall as their rows
- *(forms)* What a field says about its value is a mark in the control, as its error is
- *(native-bridge)* Node.insert adds a symbol as it adds a component
- *(forms)* Nested fields and pickers slide in as pages of one popover
- *(editor)* The outline is a pane below the lists of documents, resized by its edge and folded by its header
- *(editor)* A document opens again where its canvas was left, with nothing selected
- *(native-bridge)* Asset metadata is one more schema of the site's forms, and a document field is a form's field
- *(native-bridge)* Document properties, document types and symbols over the bridge
- *(core)* Create documents in two steps, the slug saying its address and whether it is free
- *(core)* A JSON form field can say something under its control
- *(core)* PopoverStack slides pages through one popover, its height following the one that shows
- *(backend)* Check whether a tree slug is free, with its full path and holder
- *(backend)* Create pages, templates and symbols from a type or a template with properties

### 🐛 Bug Fixes

- *(deps)* Domutils 4.1.2 in the backend image, for CVE-2026-145164 and CVE-2026-145165
- *(ui)* The first page of a popover shows in StrictMode, and Escape leaves no page while it submits
- *(ui)* A press on a resize edge folds nothing, and a double-click finds the size from before the largest one
- *(native-bridge)* A document without a page in the asked state answers not_found
- *(native-bridge)* A form loaded again keeps an edit held back, and a field whose item is gone starts nothing
- *(create)* Next waits for a template's properties and drops a check the form has moved past
- *(forms)* Submitting again drops the errors of the last attempt
- *(create)* Refusals land on their field, and a deleted template asks for another start
- *(tree)* A homepage that exists already marks the slug in the settings
- *(forms)* A submission the server refused can be sent again
- *(core)* Going back through symbols keeps the open variant

### 💼 Other

- Publish the npm packages publicly

### 🚜 Refactor

- *(editor)* One test for a live symbol's node, shared by the outline and the native canvas
- *(editor)* One test for a symbol's node and one measure of a node, and a plainer tone story
- *(ui)* A resizable edge starts from the measured size and brings its own handle props
- *(ui)* The resize handle and its drag logic work on any edge
- *(core)* The left panel builds its routes from the workspace paths
- *(core)* Each PopoverStack page keeps its own focus and way back

### 🧪 Testing

- *(core)* Every spec unmounts what it rendered, so no timer outlives its page
## [0.44.0] - 2026-12-23

### 🚀 Features

- *(core)* Prefill the sign-in email an app asks for
- *(create)* Let the native app on this Mac create and start sites

### 📚 Documentation

- Point links to rblocks.dev
## [0.43.2] - 2026-12-22

### 🐛 Bug Fixes

- Close the security and performance findings of the release audit
## [0.43.1] - 2026-12-22

### 🐛 Bug Fixes

- *(core)* Let canvas frames use their full width when the site reserves room for a scrollbar

### 🚜 Refactor

- *(core)* Let a host control the open tab of the administration
## [0.43.0] - 2026-12-22

### 🚀 Features

- *(docs)* Show the editor building a page while scrolling the homepage
- *(docs)* Add a changelog written from each release
- Check CSS module class names with the TypeScript content mapper
- *(next-integration)* Build the image with a deployment id and the Cloudflare SDK
- *(next)* Share revalidations and CDN purges between instances through Redis
- Replay every kind of missed cache change after a subscription reconnects
- *(next)* Purge the CDN at start only while a release rolls out, when Redis tracks it
- *(next)* Tag cached pages for Cloudflare and purge them when tags revalidate
- *(create)* Add features to existing sites, pass the npm token as a secret mount

### 🐛 Bug Fixes

- Replay every cache change an app missed while disconnected
- *(core)* Let Next trace the cache and CDN modules through subpath imports
- Type-check and build on TypeScript 7.1
- *(core)* Check the purge token at every start, and count a rollout from its first purge
- *(core)* Look at the shared purge queue again after Redis failed, and refund unsent purges
- *(core)* Retry a failed cache sync and never skip another instance's change of a tag
- Start background spans in traces of their own, outside the request that queued them

### 🚜 Refactor

- Move the cache and CDN modules that don't depend on Next.js into core
- *(core)* Read Retry-After from any headers, import utils through package imports

### 🧪 Testing

- Run a deployment e2e with two instances, two releases and a fake CDN on kind

### ⚙️ Miscellaneous Tasks

- Update fallow to 3.59 and save the health baseline per function
## [0.42.1] - 2026-12-18

### 🐛 Bug Fixes

- Run containers on Node 26.15.1 without npm and scan images with Trivy, bump dependencies, migrate to fumadocs 17
## [0.42.0] - 2026-12-15

### 🚀 Features

- *(backend)* CurrentUserImage answers the signed-in user's profile picture
## [0.41.0] - 2026-12-11

### 🚀 Features

- Delete permanently and empty trash for pages, symbols, templates and collections

### 🐛 Bug Fixes

- *(core)* Mark live trash entries with an icon and tooltip instead of a badge

### 💼 Other

- Super-release 1.20.0 plans the release preview of a stacked pull request
## [0.40.1] - 2026-12-10

### 🐛 Bug Fixes

- *(next)* Support Next 16.5 and bump to 16.5.1

### ⚙️ Miscellaneous Tasks

- Define dependency versions once in a pnpm catalog
- Bump msw to 3.0.9 and drop the worker patch
- *(backend)* Bump hocuspocus to 4.10.0 and drop the awareness ownership workaround
## [0.40.0] - 2026-12-05

### 🚀 Features

- *(backend)* Draft reads of a publishable collection filter by $status

### 🐛 Bug Fixes

- *(core)* An enum field's labels follow the values its schema lists
## [0.39.0] - 2026-11-29

### 🚀 Features

- *(core)* A richtext value editor edits a stored value without a document
- *(core)* A collection's first image field leads its grid
- *(core)* CSV records part by part, form issues of a failed parse, and list fields with their collection
- *(core)* Site preview in steps: the live page, starting and ending draft preview
- *(core)* A collection's index keys for clients, and CSV parts without a header
- *(backend)* Relative moves for collection items
- *(backend)* Who last updated a collection item
- *(backend)* Announce publishable draft writes
- *(backend)* Announce site schema revisions

### 🐛 Bug Fixes

- *(native-bridge)* The canvas outline follows a node a script moves

### 🚜 Refactor

- *(core)* The preview hook returns only what its callers read
- *(core)* The preview toolbar runs on a headless usePreviewControls

### ⚡ Performance

- *(core)* A change to attributes alone wakes only the frame observer's attribute subscribers
## [0.38.0] - 2026-11-26

### 🚀 Features

- Tree node usages take several nodes
- Asset picker management, file replace with versions, trash purge

### 🐛 Bug Fixes

- A null pDanglingOnly counts as the default in tree node usages

### 📚 Documentation

- The asset download descriptions name access tokens
## [0.37.1] - 2026-11-22

### 🐛 Bug Fixes

- Fixed anonymous layout and made it scrollable again
## [0.37.0] - 2026-11-21

### 🚀 Features

- *(mcp)* Node reads, stale-edit guard, `__id` round trip, definite screenshot answers

### 🐛 Bug Fixes

- *(core)* External fields without an input offer no refresh and keep no failure
- Added error slider example states, adjusted styles
## [0.36.0] - 2026-11-19

### 🚀 Features

- Per-client session handoff and configurable native client

### 🐛 Bug Fixes

- *(core)* Show form errors for edited fields, error summary after submit

### 🚜 Refactor

- *(core)* Spec untested helpers, split the longest functions

### ⚙️ Miscellaneous Tasks

- Update fallow to 3.44, keep branch functions under the size limit
- Bump @rjsf to 6.11.1, drop --native-app-client-id
- Bumped better-auth to latest
## [0.35.1] - 2026-11-15

### 🐛 Bug Fixes

- Create skill dirs by default, pass down `loading` to tree within lookups
## [0.35.0] - 2026-11-15

### 🚀 Features

- Expose installable `SKILL.md` for agentic usage
## [0.34.0] - 2026-11-14

### 🚀 Features

- *(native-bridge)* Resolve colors for native color fields

### 🐛 Bug Fixes

- Require zod 4.6.7
- *(core)* Update Tiptap to 3.34 and y-tiptap to 3.3

### ⚙️ Miscellaneous Tasks

- Run fallow 3.42 until the action verifies 3.43 on glibc
- Lock actions in actions.lock and update fallow to 3.43
## [0.33.0] - 2026-11-13

### 🚀 Features

- *(native-bridge)* Node copy, paste and command state

### 🐛 Bug Fixes

- *(core)* Define the dispose symbols where WebKit lacks them

### 🚜 Refactor

- *(native-bridge)* Reuse core's paste placement and snapshot decoding
- *(native-bridge)* One hit test per node query and shared drop rules

### ⚙️ Miscellaneous Tasks

- Fixed lint errors, bumped react-doctor
## [0.32.0] - 2026-11-11

### 🚀 Features

- *(core)* Slider widget for number fields, date bounds and intersections
## [0.31.1] - 2026-11-08

### 🐛 Bug Fixes

- *(core)* Hold the authorize route while a sign-in redirects
- *(core)* Hold the authorize route while a sign-in redirects
## [0.31.0] - 2026-11-07

### 🚀 Features

- *(native-bridge)* Stream the watched node's external fields and refresh them
## [0.30.1] - 2026-11-05

### 🐛 Bug Fixes

- *(core)* Focus a new richtext editor once it is created
- *(core)* Focus richtext editors without scrolling or refocusing
## [0.30.0] - 2026-11-05

### 🚀 Features

- *(core)* Let the native app write assets

### 🐛 Bug Fixes

- *(core)* Ask once for a session that joins again before its first ask went out
- *(core)* Drop room frames while the collaboration socket is down
- *(core)* Join each room in a session of its own
- *(core)* Leave a room at once and rejoin it once the server closed it
- *(core)* Let a room take over from one that has yet to leave
- *(core)* Ask once to renew a session that a renewal could not renew

### 🚜 Refactor

- *(core)* Look a room up by name in one place
- *(core)* Share the expiry check's failure handling with renewals
- *(core)* Defer destroys by a task timer instead of a frame

### 📚 Documentation

- *(core)* Drop the JSDoc of recoverSession and useOwnedPageDocument
- *(core)* Correct the recovery and page document comments
- Trim the branch's comments to short documentation
## [0.29.1] - 2026-11-04

### 🐛 Bug Fixes

- *(native-bridge)* Keep native asset edits to the field's options

### 🚜 Refactor

- *(core)* Let showSelectedAssetCaption take a missing editor
- *(native-bridge)* Hand every attached richtext editor its asset options
- *(native-bridge)* Build native asset edits on core's image edit helpers
## [0.29.0] - 2026-11-04

### 🚀 Features

- *(native-bridge)* Open native's routes in place in one page
- *(native-bridge)* Count the pages of one native editor as one client

### 🚜 Refactor

- *(core)* Read the local client group once per pass
## [0.28.0] - 2026-11-03

### 🚀 Features

- *(core)* Control a frame's inert apart from interactive

### 💼 Other

- *(native-bridge)* Move lucide-react to dev dependencies
## [0.27.0] - 2026-11-03

### 🚀 Features

- *(next)* Show the app skeleton while the editor loads
- *(native-bridge)* Edit richtext in place on the canvas
- *(core)* Select a range when a richtext field activates
- *(core)* Renew a refused session through a recovery seam
- *(core)* Follow an external language or ui_locales without saving it
- *(native-bridge)* Canvas, selection, overlay, node commands and outline
- *(next)* Native page, discovery document and well-known rewrites
- *(native-bridge)* Bridge session and native page shell
- *(core)* Ship the GraphQL schema and the core version
- *(backend)* Relative tree moves computed on the server
- *(backend)* Native session handoff bound to the app's grant
- *(backend)* Built-in native app client
- *(native-bridge)* Package skeleton

### 🐛 Bug Fixes

- Fixed import
- *(core)* Report each live delete of the open node once
- *(core)* Write nothing for a form change without a field path
- *(core)* Retry work refused on an older session without renewing again
- Reject bridge requests after a failed hello and settle failed renewals
- *(core)* No retry for an operation dropped during renewal
- *(core)* Keep the provider props split out of the providers module
- *(core)* Editing presence withdraws its claims on dispose
- *(backend)* Handoff code redeems only from its header
- *(backend)* Handoff sessions expire with their grant

### 💼 Other

- Next apps take the formatjs plugin from the root
- Resolve the swc plugins from the root

### 🚜 Refactor

- *(native-bridge)* Reuse core richtext helpers
- *(native-bridge)* Mark remote edits like the web editor
- *(native-bridge)* Answer lookups through the core lookup client
- *(native-bridge)* Stream inspector values through core form sessions
- *(native-bridge)* Name fields by index path on the wire
- *(core)* Export focusing an editor at an initial selection
- *(core)* Share where an editing marker sits in its frame
- Drop checks and node commands from core
- Outline labels and icons from core
- Split provider props in one place
- *(native-bridge)* Report presence from the room, claim nothing
- *(core)* Read editing claims per client
- *(core)* Route reactions to the document target as useWorkspaceGuards
- *(core)* Pure camera composition in ui/canvas geometry
- *(core)* CanvasFrame takes the host ref and registration returns its removal
- *(core)* Caret placement, field isolation and EditorPageRenderer for richtext activation
- *(core)* Session gate and language in the workspace providers
- *(core)* Document target as the complete session controller
- *(core)* Export camera transform and fit helpers from ui/canvas
- *(core)* CanvasFrame with frame registration in the frame module
- *(core)* RichTextFieldView with pluggable richTextActivation
- *(core)* Router-free document session with useDocumentTarget and OpenDocument
- *(core)* Shared backend and workspace providers
- *(core)* Server-safe viewport entry with the editor frame list
- *(core)* Outline rows and drop targets in one pass
- *(core)* Node commands for every edit path
- *(core)* Hit-test primitives take a FrameSurface
- *(core)* Form issues, description and writer outside the RJSF adapter
- *(core)* Toolbar layout and state in a React-free toolbar model
- *(core)* Pure outline model shared by the structure tree
- *(core)* Server-safe viewport sizes with viewportFrame
- *(core)* Node commands for remove, duplicate and move with undo capture
- *(core)* FrameSurface as the minimal hit-test and selection input
- *(core)* Extract React-free applyFormChange from the yjs form binding
- *(core)* Export describeFormSchema and zodIssuesOf form helpers
- *(core)* Pure toolbar model shared by toolbar buttons

### 📚 Documentation

- *(core)* Drop the stale registerIframe doc block

### 🎨 Styling

- *(core)* Format avatarUrl
## [0.26.2] - 2026-10-30

### 🐛 Bug Fixes

- Bumped `znv` and `super-release` to latest
## [0.26.1] - 2026-10-30

### 🐛 Bug Fixes

- Name a missing second factor at the token exchange and in MCP tools
- Answer refused GraphQL credentials with 401 and WWW-Authenticate challenges
- Upgrade Hocuspocus to 4.8.0 and yjs to 13.6.33, and check health on PORT
## [0.26.0] - 2026-10-27

### 🚀 Features

- *(backend)* Share auth rate limits and trace collaboration over REDIS_URL
- *(core)* Log Redis outages once and share the ioredis tracing config

### ⚙️ Miscellaneous Tasks

- Run Valkey for the Redis tests
## [0.25.1] - 2026-10-27

### 🐛 Bug Fixes

- *(core)* Accept Unix socket OTLP endpoints without exporting to them
- *(core)* Write log levels as labels so log platforms read the severity
## [0.25.0] - 2026-10-26

### 🚀 Features

- *(create)* Add a Railway deployment feature and commit new sites

### 🚜 Refactor

- Split the functions that grew past 60 lines

### 📚 Documentation

- *(core)* Say when a service token client needs its resource
## [0.24.0] - 2026-10-26

### 🚀 Features

- *(core)* Render surface hooks, mirrored root classes and viewport height in canvas frames
- Write receipts for tokens that may write but not read
- *(core)* Type the optional __id on array items of collection data

### 🐛 Bug Fixes

- *(core)* Leave aria-readonly off combobox chips
- *(core)* Focus a dialog that opens on its loading state
- *(core)* Scroll at once while dragging rows with the keyboard
- Keep msw mocks working after the service worker restarts
- *(core)* Keep one auth client per AuthClientProvider mount
- *(core)* Leave focus to the dialog that follows a confirm
- *(core)* Keep the reauth dialog's content while it animates out
- *(core)* Tell whether an upsert added the item it could not read back
- *(core)* Keep a reversed stuck-header collapse in place
- *(core)* Animate collapsing a component list category below its stuck header
- *(core)* Separate array sections after the fields of a form pane
- *(core)* No links inside richtext fields without the link feature
- Report token errors and rate limits, and keep token clients per process
- *(core)* Give the collection grid's publish status column its own id

### 🚜 Refactor

- *(core)* Generate the msw mocks over the client preset's typed documents

### 🧪 Testing

- *(core)* Load the link form before the bubble menu stories

### ⚙️ Miscellaneous Tasks

- Update fallow to 3.36 and drop config entries that change nothing
- Update MCP SDK to 2.4, Storybook to 10.6.3, Vitest to 5.0.5 and msw to 3
## [0.23.1] - 2026-10-25

### 🐛 Bug Fixes

- Fixed performance / rerendering issues for datagrid and tree (subscriptions)
- Added missing animation for component preview collapsibles, fixed remounting documents on schema changes
- Fixed issues with ios / webkit touch input handling for editor event's and tree rows
## [0.23.0] - 2026-10-25

### 🚀 Features

- Added missing draft resolvers for documents and collections within mcp apps, fixed local `development` conditions within next configuration with custom resolver

### 🐛 Bug Fixes

- *(editor)* Remount the version diff when the history kind changes
- *(collab)* Cap awareness clients per connection and log drops once
- *(document)* Refuse writes on destroyed documents and create owned documents on commit
- *(collab)* Merge claims into shown markers at the cap and normalize claim via
- *(editor)* Size the canvas skeleton like the primary frame
- *(collab)* Bound peer awareness state on read and on the server
- *(collab)* Close the Yjs proxy, document lifecycle and awareness findings from #218

### 🚜 Refactor

- Finish the item tool and subject dialog consolidation and share small helpers
- *(collab)* Parse editing awareness once per state and keep one check per rule
- *(schema)* Import schema helpers from their modules and drop the schema-utils barrel
- Consolidate duplicated tool, dialog and grid code and split schema-utils
- *(collab)* Simplify awareness parsing and the remote editing reader
## [0.22.0] - 2026-10-24

### 🚀 Features

- Added loading skeletons for different routes and properly support DPoP

### ⚙️ Miscellaneous Tasks

- *(docs)* Publish storybook next to the docs on GitHub Pages (#254)
## [0.21.0] - 2026-10-20

### 🚀 Features

- #181 #180, MCP collection tools on patch, upsert and import upsert writes; #217 follow-ups; #223 streamed CSV export

### 🐛 Bug Fixes

- Coverage merge adds E2E hits by line instead of diluting unit statements; split template creation result handling
- Read refusals list every problem, $ancestors honor fields, batch repeat checks in core; perf-seed write bench and read probes
- Batch unique value and sibling slug repeats refused per item; MCP scenario fixes for patch paths, meta references, preview wording, template copies and cancelled uploads
- #220, server-placed sibling order keys and tree sync gaps; MCP fixes from the collections exercise
## [0.20.0] - 2026-10-19

### 🚀 Features

- #109, the preview toolbar follows the editor's saved language, theme and color scheme (carried in the preview token and cookie); fixed racy appearance and reauth stories
- Setup preview/draft rendering, #110, #111, #184, setup e2e tests #145

### 🐛 Bug Fixes

- Fixed theme race on slow connections, fixed view transition glitches
- Variants panel is titled Variants with a Versions list, and a form's action bar keeps its top border at the end of a scroll
- #109, draft pages read their variant list with the page, date-fns stays out of the editor's first load, CI fallow and badge jobs use a full install

### 🚜 Refactor

- #109, preview starts with a same-origin POST, tokens are checked only at mint time and drafts are read with the app's content:read machine token

### ⚡ Performance

- Tracing loads and patches nothing unless traces have an exporter; observability review fixes
## [0.19.0] - 2026-10-18

### 🚀 Features

- Added collection publish/unpublishing, improved query performance (#237)

### 🐛 Bug Fixes

- External data and union scope, schema guards, MCP edit checks (#221, #222, #216) (#238)
## [0.18.0] - 2026-10-18

### 🚀 Features

- Added collection publish/unpublishing, improved query performance (#237)
## [0.17.0] - 2026-10-17

### 🚀 Features

- Export references as simple strings where possible, fixed json column expansion, cleanup / split larger files (#236)
## [0.16.0] - 2026-10-17

### 🚀 Features

- Publish changes as history pointers, collection item history and item audits (#233)
- Authorized apps tab and immediate revocation of app access (#199)

### 🐛 Bug Fixes

- Restore re-homing, tree picker freshness and inspector follow-ups (#234)
- Keep the heading node for heading single blocks without the tags feature
- #228, make sure to validate input schema's within server action
- Smaller deepsec follow-ups (publish fingerprints, upload sizes, Yjs repairs) (#213)
- Deepsec follow-ups on the symbol trash stack (#198)

### ⚙️ Miscellaneous Tasks

- Large-site seed package (@rblocks/perf-seed) and paging fixes (#232)
- Bumped nextjs
## [0.15.0] - 2026-10-14

### 🚀 Features

- Put the add button of top-level records in their header like arrays; fields read the submitted flag from its own context so error list changes no longer re-render every field, and the object templates drop memo wrappers that never skipped a render
- Add field.record with themed key and value rows, a no-items hint as tall as one row, blank new entries and a docs page; draw the external refresh button on radio inputs, give every union option its own uiSchema, anchor the external input on its meta carrier, and share the object entries block
- Render external fields without editor input, such as fixed collection and document lists, collapsed by default with a "Configured by schema" hint
- Announce draft meta changes of document variants through a documentMetaChanged subscription and refresh the editor's document lists on it and on applied publishes, so meta edits show in lists once saved
- List pages in components with documentQuery, typed per listed document type, with an editor-picked parent and optional pages below it, per-type filters on indexed meta fields and orders, resolved live through the app and in the editor from drafts with the open variant pinned, in the preview as the preview reads, refreshed on tree and variant changes, checked against the document types in defineApp, sharing list controls, labels, the resolver skeleton, burst scheduling and batch settling with collectionQuery, plus a Subpages example block (#191)
- Index document meta fields like collection fields, with index_field holding collection and document type fields, per-variant draft and live value rows kept by a trigger and the reindex, meta filters and sorts on documentItemsList for a single $type whose sorts walk the value index and whose selective values narrow the documents through it, a documentIndexChanged subscription expiring document listings after reindexes, and typed meta conditions and sort keys in the document client (#190)
- Announce variant window flips from keyed graphile-worker jobs scheduled in bulk per statement, report documentsChanged and live content paths in publish targets, tag document listings with documents, coalesce variant event revalidations, and read published pages in Next through content.documents with page-level tags for identifying reads, shared read helpers and page meta shaped through the documents read path (#188, #189, #135)
- Read pages like collection items through documentItemsList, documentItemsCount and documentItemsBatch, live or draft, each showing the variant its context picks, with folders left out, structural filters, tree, name and timestamp orders, cursor and offset pages and context-bound ancestors, typed per document type in createDocumentClient, sharing paging, batch, permission and count helpers with collections (#187)
- Resolve variants through one rule for live, draft and preview reads, taking a variant context of a date and pinned variants, with draft reads seeing every variant and no baseline fallback, expose Document.resolvedVariant and DocumentVariant.draftMetadata, seed new variants with the baseline draft content and meta, and show a no-variant state in the preview at dates without a matching variant (#113)
- Tag single-item collection reads by the items they found, expanded and sit below, name changed items in publish targets and collection notifications, and invalidate item tags on publishes, writes, reindexes and asset changes (#185)
- Expand references nested in objects, lists and union branches with per-entry fields, typed down to the fields each entry reads, and resolve props along nested paths (#177, #183)
- Collection queries filter by item timestamps and page by offset (#179), combine conditions with ne, notIn, exists, all, $or and $not through a shared owner-agnostic filter layer (#178), walk field-sorted pages in index order with conditions on the sort field pushed into the walk so broad filters stop early, and expand nested reference paths with per-entry fields over the wire (backend part of #177, #183)

### 🐛 Bug Fixes

- Close database races found in the concurrency review
- Refetch only mounted collection list queries after a change, so Apollo no longer warns about the unmounted DeletedCollectionItems query
- Fetch published pages once more with a fresh service token when the API refuses the cached one, through a withFreshToken helper shared with content requests
- Let the Yjs sync see a prebuilt richtext doc once at mount with its write muted, so clearing all text as the first edit reaches the stored value
- Render the inline add entry button only when an entry can be added, so the last section of a form inside a panel shares the frame's bottom edge again
- Scroll popover content within the available height, anchor form popovers to their trigger when the form leaves no room beside it so reopened long popovers stay in view, keep dragged array rows inside their list so a scrolling popover cannot grow endlessly, and defer virtualizer resize handling to animation frames
- Stack field labels in array rows narrower than 16rem through a container query, and line up the drag handle and item actions with the control there
- Hide the key label of object and array record values, whose key input already names them, and add a records story for them
- Name collection items in the publish dialog and the audit log by their collection label in the editor's language
- Show the refresh button and load errors of external fields with array, union or record inputs in the header those fields draw, and keep record inputs open
- Place the label of multiple links at the side again
- Build the form schema of optional external fields instead of overflowing the stack
- Treat external fields with a discriminated union input, such as multi-type document lists, as external so they show the refresh button and load errors
- Refresh document lists that read ancestors on any draft meta change, and check select-all only when every selectable row present is selected
- Hide a tab panel while Base UI ends it, so switching tabs never shows two panels for a frame, and drop selected ids of rows that left a data grid's data, so select-all clears after deleting the selected rows
- Review findings on the documents content API: tag document reads that use within on meta references with the referenced collection, type within on meta tree references, keep nested $or/$not $type from narrowing reads, accept a one-element $type in as a single type, default published to false on the batch fields, lock variants while indexing their meta and while flipping their window, queue window flips behind publishes, count injected conditions and check fixed orders, filters and index markers of documentQuery fields at startup, memoize the preview read and list live pages in the live preview of templates
- List the top-level pages, or every page with pages below, when a documentQuery has no parent picked instead of answering with an error, and show external field errors in a popover with the message and copyable details (#191)
- Name live tree items a publish moves in its targets, keep collection tags for within referrers and oversized item-tagged reads, reject empty list conditions, check filter limits before the sort pushdown, dedupe filter joins exactly, and type deep reference keys and always-present timestamps correctly (#177, #178, #185)

### 🚜 Refactor

- Split executeGraphQL's request into building the request and reading its data
- Replace a refused token once inside executeGraphQL through a tokens option, clear only the refused token from the cache, pass the published content source straight to page fetches, and encode blog post links
- Prime y-tiptap through its own mutex, let ObjectPreview read its header suffix and label position, share the dropdown collision avoidance and pointer story fixtures, name the side popup room parts, cap popups by the available width, and use tokens and clamp in the row layout and drag modifier
- Share the header actions and the add entry button, size the no-items hint with the shared empty state and the record row with the field grid, drop leftover memos, the default wrapper and unused submit state; fix: give record values their uiSchema, an empty record default and a schema path, and hide the key label of union and radio record values
- Simplify the documents content API and list fields: derive the select-all state from the rows present instead of pruning selections, share list field builders, order config, input checks and props shaping, share field value and list field SQL between collections and documents, split the documents reindex into search and meta parts locked per batch, evaluate value field lookups once per row, read collection lists like the preview, key list resolves on read values, refresh document lists per changed type and on collection trees they filter within, and share listing tags in Next

### ⚙️ Miscellaneous Tasks

- Remove comments that restate the code or its rationale across the content API work, and trim the remaining public API docs to one clause
## [0.14.0] - 2026-10-13

### 🚀 Features

- Area switch highlights the target on click (optimistic area tied to the navigation transition, slide starts within a frame), modifier clicks keep native link behaviour via a shared isPlainClick util
- Editor remembers each document's view (camera, selection and outline expansion restored when a document opens again, kept per document id for the session), canvas getTransform, outline shows the tree skeleton while its document loads
- Shell keeps its state across the CMS and preview (side panels and the topbar menubar/area switch hidden with Activity instead of unmounted), left panel follows only real changes of the workspace kind
- #119, localized collections (createCollections factory with extracted and compiled en/de catalogs, formatjs SWC ids with literal descriptions, intl:verify in qa), core field labels translated at render time (collectionQuery/collectionPick controls, collection labels resolved late, color preset names), two-line field labels and top labels for list controls, cached form schema conversion and lazy props form, Fields/Collections Storybook overview with query and pick stories, markdown tables in Storybook MDX, localization docs for collections
- #119, #123, tree picker for references into trees with status lines, lazy tree reads and maxItems, referencedBy reads with within, per-read fields and named collections, $notWithin filter, search vectors in a side table, order keys before insert, grid refresh buttons and optimistic tree reorder, segmented nav indicator, combobox maxItems and live labels, preview nested default slots, settings and admin tabs fill
- #119, stored tree paths with slugField, subtree deletes and restore re-homing, live paths at publish, $tree sort, $within/within/$slugPath filters, $ancestors expand, tree grid paging, trash nesting and restore location picker, collection query subtree switch, category route example, collection save events, collectionPick max enforced
- #119, #123, collectionQuery and collectionPick fields with the built-in collection resolver, component refetch with paging, one-statement collection batches, dot-path expand and resolve, tree collections with parentField, onDelete remove for references
- #123, self references by name, null filter on indexed fields, referencedItemsList nesting guard, empty value statistics
- #121, #123, referenced items in one query for GraphQL and find expand, shared item reference schema, 500-value in filters
- #121, #123, resolver deadlines, cache lifetime propagation, field projection and expand in the content API, backend item validation, grid references from the reference index
- #122, #123, collection trash with restore conflicts and permanent delete, blog section on pages, component list category gap
- #123, collection resolve and blog example, reference columns, page link warnings, narrower CMS refresh
- #123, collection item references, publish reference warnings, item usage checks, collection counts resolver
- #122, CMS view for collections, data grid row reorder, editor subscriber recovery
- #121, typed content API for collections, streaming CSV import and export
- #120, collection publishing and audit timeline, audit index and count performance
- #119, #120, field search and index markers, schema-derived index spec, collection storage

### 🐛 Bug Fixes

- Segment indicator slides with a compositor transform animation (no stutter while the canvas mounts), only when the active segment changes, area switch moves its highlight in the route's commit
- Shell no longer remounts when a document opens or closes (document providers stay mounted with a nullable document, own Hocuspocus room lifecycle, shared deferred destroy), area switch animates and returns to the last view, sync status shows no document after leaving, symbol fallback skipped without a symbol stack
- #119, code review fixes for collections (write schema definer, order key validation, restore conflicts per item, slug path suggestions, live path depth cut, pending unpublish kept, sortable append lock, changed events without operations, trash path cycles, uncapped $slugPath), editor route lazy-loads richtext rendering and the collection resolver, next collections spec, production-mode health tracking with backend entry points, trimmed comments and docs
- Small layout fix, missing schema

### 🚜 Refactor

- #119, health refactor of long and complex functions into hooks, subcomponents and module helpers (production health 88.8 to 91.9, functions over 60 lines 252 to 150, no complexity findings outside tests), shared admin grid row actions, field clear button, restore grid dialog, frame queue and pointer capture utils, story fixture dedup, static richtext loaded through a # specifier for the dev server

### ⚙️ Miscellaneous Tasks

- Fixed flaky tests
- Move `labelPosition` back to top by default
## [0.13.0] - 2026-10-11

### 🚀 Features

- #80, extended context menu, #81, added + button for node actions
- #82, adjusted groups, added keyboard shortcut for opening, added controlled component-add, adjusted empty state handling
- #82, added group support for component preview popover

### 🐛 Bug Fixes

- #84, read metadata from schema

### ⚙️ Miscellaneous Tasks

- Cleanup
- Simplify, cleanup
- Simplify, cleanup
## [0.12.1] - 2026-10-11

### 🐛 Bug Fixes

- Adjusted tooltip positions
## [0.12.0] - 2026-10-10

### 🚀 Features

- Improved keyboard support for tree select
- Bumped base-ui to latest

### 🐛 Bug Fixes

- Adjusted selected node layout, adjusted keyboard functionality/navigation, adjusted focus states, simplifications
- Bumped better-auth

### ⚙️ Miscellaneous Tasks

- Wording
## [0.11.5] - 2026-10-09

### 🐛 Bug Fixes

- Added missing css import, reduced public css export to single entry
## [0.11.4] - 2026-10-09

### 🐛 Bug Fixes

- Removed hover processing, bumped fumadocs-twoslash integration
## [0.11.3] - 2026-10-08

### 🐛 Bug Fixes

- Added skeleton for settings modal, smaller layout tweaks, adjusted status indicator (#173)
## [0.11.2] - 2026-10-08

### 🐛 Bug Fixes

- Bumped react-intl, bumped twoslash, removed typescript 6
## [0.11.1] - 2026-10-08

### 🐛 Bug Fixes

- Fixed timing issues with canvas events between frames, bumped next.js to latest
## [0.11.0] - 2026-10-08

### 🚀 Features

- Added display name adjustments and avatar upload, minor bugfixes (firefox sidebar rendering), fixes #63
- Added user session list + revoke; uniformed UI, fixes #62
- Added theme switcher, fixes #61

### 🐛 Bug Fixes

- Fixed flaky test

### ⚙️ Miscellaneous Tasks

- Added uploading state
- Refactoring
## [0.10.1] - 2026-10-06

### 🐛 Bug Fixes

- Handle missing homepage slug, refactored cache notifications / simplified logic; Added propper symbol cache invalidation. (#170)
- Match presets and max screen width properly, disable unreachable presets
## [0.10.0] - 2026-10-05

### 🚀 Features

- Added input lookup resolver support, aligned resolvers, cleanup (#169)

### 🐛 Bug Fixes

- Make `searchPrompt` customizable, fixed clickable area, docs

### ⚙️ Miscellaneous Tasks

- Bumped super-release
## [0.9.2] - 2026-10-04

### 🐛 Bug Fixes

- Simplified larger files & functions, removed unused code, fixed tree keyboard focus, fixed flaky tests

### ⚙️ Miscellaneous Tasks

- Bumped super-release
## [0.9.1] - 2026-10-03

### 🐛 Bug Fixes

- Bumped `super-release` properly

### ⚙️ Miscellaneous Tasks

- Bumped packages
## [0.9.0] - 2026-10-03

### 🚀 Features

- Added screenshot tools for mcp apps and web-mcp, made `caption` optional and optionally hidden for overwrites

### 🐛 Bug Fixes

- Adjusted zod imports to be tree-shakable with turbopack
## [0.8.0] - 2026-10-02

### 🚀 Features

- Added generic support to sniff `zip` files/containers, added support for dot-lottie files, cleanup

### 🐛 Bug Fixes

- Fixed tab's missing overflow; added scroll fade to tabs, unified scroll fades (+ added safari support); fixed tab shrinking
- Fixed d+d for component previews in safari
- Fixed initial oauth self registration scopes, made sidebars responsive, fixed negative canvas / rotations

### ⚙️ Miscellaneous Tasks

- Bumped fallow
- Cleanup
## [0.7.0] - 2026-09-28

### 🚀 Features

- Editor shortcuts, tooltips, node clipboard and canvas reveal #70 #72 #73 #74 #75
- Added missing stories for reauthentication, unified more dialogs / error messages, fixed theme colors, added scope extension
- Added e2e mcp tests
- Added machine token client handling for mcp, closed audit gaps, cleanup

### 🐛 Bug Fixes

- Fixed missing lazy array items
- Make the logged in view lazy, fixed flaky tests
- Adjusted cache read
- Optimized, linting / fmt

### ⚙️ Miscellaneous Tasks

- Fixed complex selectors
- Ignore complex selectors
- Added files
## [0.6.1] - 2026-09-25

### 🐛 Bug Fixes

- Reworked tiptap, plugins, presence state and optimized performance; Unified dragging of asset nodes, fixed placement of asset nodes (#162)
- Fix slow trackpad zoom when in energy saving mode / low fps rendering; Adjusted mouse wheel speed for gestures
## [0.6.0] - 2026-09-25

### 🚀 Features

- Removed implicit "homepage/index" slug, made all slugs configurable, added missing error message propagation, added duplicate documents/symbols etc. #65, #66, #67, #68

### 🐛 Bug Fixes

- Additional linting rules, bumped oxlint

### ⚡ Performance

- Refactored tree / publish ops handling with large trees; reduced ws traffic / notifications;

### ⚙️ Miscellaneous Tasks

- Added missing files
- Style adjustments
- Bumped fallow
## [0.5.0] - 2026-09-24

### 🚀 Features

- Added reference usage panel and confirmation alert (#94), reworked grid styles / panels / overflow / border behaviours, simplify queries, added usage MCP tool
## [0.4.0] - 2026-09-22

### 🚀 Features

- Reworked asset resolvers, added watermark support, store only refs for assets, prepare for asset/link/$refs usage, cleanup
## [0.3.0] - 2026-09-17

### 🚀 Features

- Setup local idp (dex) fixtures examples, fixed role mapping, added missing passkey signup on invite, improved combobox, added dialog patterns, cleanup
## [0.2.1] - 2026-09-16

### 🐛 Bug Fixes

- Cleanup data-grid, aligned grid width's, fixed rerender on resizing columns, adjusted link popover collision handling

### ⚙️ Miscellaneous Tasks

- Bumped `super-release`
## [0.2.0] - 2026-09-15

### 🚀 Features

- Audit trail with unified timeline, admin UI, retention and MCP tool
- User management, identity providers, asset trash and destructive-action confirms (#151)

### 🐛 Bug Fixes

- Adjusted public api surface

### ⚙️ Miscellaneous Tasks

- Bumped react to `^19.3`
- Refactored backend; reduced startup time, adjusted what modules are externalized, reduced core import impacts, fallow hygiene (#154)
## [0.1.2] - 2026-09-10

### 🐛 Bug Fixes

- #71, switch tab on node selection (#150)
## [0.1.1] - 2026-09-09

### 🐛 Bug Fixes

- Fixed double notification calls, remove unpublished variant notifications, bumped `react-jsonschema-form`, fixed `NumberField` behavior, see https://github.com/rjsf-team/react-jsonschema-form/issues/5241 (#39)
## [0.1.0] - 2026-09-07

### 🚀 Features

- Publish preparations, create-app / template and further adjustments, dependency updates
- Adjusted hmr, add support for reloading envs; package backend as single bundle
- Added refresh content for mcp apps; cleanup
- Adjusted resize handling, ignore maxHeight setting for now, added https dev mode
- Migrate to better-auth 1.7
- Added storybook to mcp; migrated some tests; additional test coverage, adjusted iframe height calculations
- Added mcp apps / document / component previews (#24)
- Added basic webmcp server implementation, refactoring, cleanup (#23)
- Simplified asset dialog; added thumbhash preloaders (#21)
- Added form example, add reading action state / api (#20), removed navigation blocking again
- Refactored preview / draft / live; Made current version more clear, added state transitions
- New testimonials example, adjusted client renderer to fetch only (#18)
- Setup preview frame, added unit to number-field
- Add restrictions for document allowedTypes and symbol adjustments (#16)
- Forward gesture events for overlays, cleanup, refactoring
- Make focal points useful, added more examples (#13)
- Simplified mcp tools, added user agent for fetcher, added references info; refactoring
- Added image edit modal for assets, improved tiptap rendering
- Adjusted badge generation, removed return types where implicit returns are possible, cleanup, name adjustments, homepage handling / link moving
- Improved presence overlays, added a virtual room for demonstration purposes, added demo case within docs homepage
- Adjusted coverage handling
- Generate coverage badges
- Added support for service workers,  update tanstack table to v9 (#92)
- Use header/footer layouts with symbols (#89)
- Further variant adjustments
- Compress thumbhash
- Adjusted render pipeline and error handling; adjusted `user` role permissions
- MCP server optimizations and features
- Added mcp server, added oauth apps, some refactoring, a11y (#83)
- Added reauth dialog required for certain features (#82)
- Added action overlay controls and knobs, adjusted overlay styles
- Presence cursors, avatars, missing translations, i18n compilations (#80)
- Split css chunks; moved some inline css styles into modules; cleanup
- Examples, small fixes here and there (#77)
- Setup backend docker build (#69)
- Added asset field picker, cleanup, refactoring; Added slash commands within wysiwyg, added link assets, setup image proxy
- Asset gallery
- Added link field (#65)
- Added partial publishing wip
- Added datagrid component (#56)
- Setup app composition (#17)
- Cleanup docs
- More docs, restrict richtext schemas
- Switched to full zod only validation, cleanup, adjustments
- Use props cache as well for our form, memoize array components
- Virtualize array items
- Implement cache for props / external data updates; cleanup
- Fixed some proxy gc/weakref issues, added fixture user, starting app layout/routing
- Handle defaults for emptyValue in uiSchema
- Bumped next.js, adjusted component preview
- Adjusted default handling, cleanup
- Switch to oxc*
- Move title and description as part of the json schema
- Add custom controls
- Added combobox to widgets
- Style adjustments, final care, added groups to select
- Added combobox (wip)
- Setup unions
- Setup unions
- Add clearable select
- Added example that uses `dist` builds

### 🐛 Bug Fixes

- Cleanup unecessary comparators (#30)
- Removed sandbox
- D&d pick next candidate, editor leaking into components, bundle size monitor (#14)
- Fixed missing external id; fixed stale d&d for virtualized items (#11)
- Fixed exit transitions for multiplayer layers (#5)
- Made db tests more resilient (#90)
- Removed trailing node extension
- Fixed stale `ytree` array observer for batched transaction
- Adjusted styles
- Configure ip address headers, bump mcp to stable `2.0`
- Fixed symbol creation race condition
- Canvas froze after tree nodes were deleted and re-added (dead observers)
- Fixed race condition
- Fixed a possible cases where we would load a phantom variant that does not exist (#71)
- Fixed css / order issues
- Sync symbol table document wide (#70)
- Fixed styles, fixed missing instrumentation, removed turbo caching
- Removed hardcoded urls
- Fixed backend
- Bumped better-auth
- Fixed variant cache reorder, removed / cleanedup claude instructions / skills (#63)
- Fixed tab order issue
- Make sure undo manager is bound to the current document in view
- Fixed missing label/description for custom fields, unify
- Focus ring adjustments
- Fixed union branch focus and navigation issues
- Fixed missing labels for arrays/unions, adjusted docs
- Fixed array reorder / object with undefined
- Improve performance for large arrays further
- Adjusted toolbar types / groups
- Render richtext nodes with readonly editors
- Fixed rich-text overlay's showing some times if they should not
- Fixed union for external fields
- Fixed type
- Fixed types
- Fixed tests, cleanup
- Fixed union switch, added tests
- Added missing display labels, cleanup move handling
- Panel adjustments / fixed double border lines in some situations
- Fixed width calculation for text overlay
- Fixed a11y for radio-segment-buttons
- Improved icon styling by default
- Simplify
- Fixed unions
- Fixed optional in docs, fixed console.log, fixed html hierarchy
- Fixed rendering issues
- Fixed sever issues with external/custom controls, refactored schema for external
- Adjusted controlled mode for radio segment
- Fixed tests and labels
- Error handling for union
- Fixed boolean fields to initialize with `false`
- Discriminative union labels
- Moved fields
- Support propper docs imports

### ⚡ Performance

- Inline-editor performance adjustments and bugfixes
- Adjust canvas rendering
- Fixed several performance issues regarding canvas, hittests, overlays, support video streaming (#73)
- Fixed array copy/delete ops / identity churn (#72)

### ⚙️ Miscellaneous Tasks

- Renamed create command, adjusted preview
- Bumped vite, swc plugins
- Bumped pnpm
- Migration to MPL 2.0 license; adjusted incompatible dependencies (ffmpeg to mediainfo.js), added package license informations
- Added tailwind linting, cleanup unused package (#22)
- Bump dependencies
- Bumped nextjs
- Keep thumbhash background
- Cleanup unused classes
- Docs updates, fixed several bugs / optimizations
- Adjusted release age restrictions
- *(docs)* Updated readmes (#93)
- Adjusted text
- Bumped nextjs to latest, fixed flaky tests
- Bumped packages, adjusted includes
- Bumped packages, migrated msw stories
- Deduplicated styles (#76)
- Bumped, fixed invalid args
- Bumped packages
- Make tests more robust
- Bumped packages
- Bumped packages
- Refactor / simplify / unify (#55)
- Cleanup
- Cleanup unused code
- Fixed build
- Use subpaths for color picker components
- Cleanup
- Bumped oxlint/ofxmt, fixed errors, fixed test warnings
- Cleanup unused code
- Added login / layouts, moved hocuspocus logic, adjustments
- Cleanup
- Restructured richtext overlay, performance improvements
- Formatting
- Perf
- Further perf optimizations, bugfixes
- Added tests for gc, avoid full serialization to json
- Enable clone
- Cleanup
- Adjustments
- Adjustments
- Adjustments
- Adjustments
- Some qa
- Moved configuration to root, qa
- Bumped packages
- Cleanup, adjusted imports, added more strict ts rules
- Bumped typescript to v6
- Cleanup / added missing linting to demo, added defaults
- Types
- Adjusted types / docs
- Adjusted types / docs
- Adjusted types / docs
- Docs / fixes
- Adjustments
- Cleanup, adjusted popover
- Cleanup
- Split components
- Added component list, generics
- Docs
- Docs, formatting
- Adjusted `undefined` handling
- Adjustments
- Bumped packages
- Adjusted custom field types
- Adjusted docs
- Refactored stories
- Removed biome, enabled all plugins
- Started migrating to oxlint
- Added support for boolean discriminators
- Fixed anyOf
- Refactored interface
- Cleanup
- Snapshot, multi
- Adjusted preview field
- Docs
- Style adjustments
- Adjustments
- Adjustments
- Use input schema
- Added performance panel
- Minor optimizations
- Added missing files
- Adjustments
- Bugfixes
- Snapshot
- Reworked structure
- Docs, removed unused features
- Docs
- Adjustments
- Adjustments
- Added build
- Removed unnecessary resolver
- Restructured repository

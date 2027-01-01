# Changelog

## [0.26.2] - 2027-01-01

Released because its dependency `@rblocks/core` was updated.
## [0.26.1] - 2026-12-31

### 🐛 Bug Fixes

- *(tiptap)* With several cells selected a block goes below the table
- *(tiptap)* A selected image has one outline

### 🚜 Refactor

- *(tiptap)* Blocks go into the nodes the schema isolates

### ⚡ Performance

- *(native-bridge)* The mask around an edited field takes no tiles
## [0.26.0] - 2026-12-30

### 🚀 Features

- *(native-bridge)* What the page draws around edited content has native's accent color
- *(native-bridge)* Tables and block inserts in rich text
- *(core)* Rich text fields take tables, and blocks can be added beside others

### 🐛 Bug Fixes

- *(tiptap)* Table menus keep their table while others edit above it, and the block picker its place at every zoom
- *(editor)* The canvas of a right-to-left site runs from right to left
- *(tiptap)* A caret at the end of right-to-left text has a place in Safari and the native app
- *(native-bridge)* The text editors' pages keep their size under a pinch

### 🚜 Refactor

- Code in rich text editors takes its size from one token
- *(tiptap)* Rich text styles nest what they say about nested content
- *(native-bridge)* Native always sends its accent color

### 📚 Documentation

- Shorter comments on the frames' text size and the editor page
## [0.25.1] - 2026-12-29

Released because its dependency `@rblocks/core` was updated.
## [0.25.0] - 2026-12-28

### 🚀 Features

- *(native-bridge)* Frames.layout says when each frame shows its document
## [0.24.0] - 2026-12-28

### 🚀 Features

- *(native-bridge)* Native resizes a frame by its edge
- *(native-bridge)* The canvas shows the frames native configures

### 🐛 Bug Fixes

- *(native-bridge)* A frame keeps its dragged width as others are configured

### 🚜 Refactor

- Exports nothing imports are private or gone
- *(core)* Overlays measure the canvas frames through one hook
## [0.23.3] - 2026-12-27

Released because its dependency `@rblocks/core` was updated.
## [0.23.2] - 2026-12-27

### 🐛 Bug Fixes

- *(native-bridge)* Requests wait for the next document's handlers after `route.open`
## [0.23.1] - 2026-12-26

Released because its dependency `@rblocks/core` was updated.
## [0.23.0] - 2026-12-26

### 🚀 Features

- *(native-bridge)* The app unlinks a symbol with symbol.unlink
- *(native-bridge)* The app turns a component into a symbol with symbol.extract and symbol.place

### 🐛 Bug Fixes

- *(core)* The symbol that replaces a component is an undo step of its own on the web too
- *(native-bridge)* The live symbols are imported by the file name the build writes

### 📚 Documentation

- The READMEs, the docs and the docs site call the product reactive blocks
## [0.22.0] - 2026-12-25

### 🚀 Features

- *(native-bridge)* The app lists the live symbols, and the canvas shows the others as in the trash
- *(editor)* Symbols stand out in the outline, and the native app learns which nodes show one
- *(native-bridge)* Node.insert adds a symbol as it adds a component
- *(native-bridge)* Node.commands names the symbol a node shows, in place of selection.node
- *(native-bridge)* Several forms stream at once, each with its own count of edits
- *(native-bridge)* Asset metadata is one more schema of the site's forms, and a document field is a form's field
- *(native-bridge)* Document properties, document types and symbols over the bridge

### 🐛 Bug Fixes

- *(deps)* Domutils 4.1.2 in the backend image, for CVE-2026-145164 and CVE-2026-145165
- *(native-bridge)* A document without a page in the asked state answers not_found
- *(native-bridge)* A form loaded again keeps an edit held back, and a field whose item is gone starts nothing

### 💼 Other

- Publish the npm packages publicly

### 🚜 Refactor

- *(editor)* One test for a live symbol's node, shared by the outline and the native canvas
- *(editor)* One test for a symbol's node and one measure of a node, and a plainer tone story
- *(native-bridge)* A form's writes reach its own listeners alone
- *(native-bridge)* The inspector's target payload has a name of its own
## [0.21.0] - 2026-12-23

### 🚀 Features

- *(create)* Let the native app on this Mac create and start sites

### 📚 Documentation

- Point links to rblocks.dev
## [0.20.2] - 2026-12-22

Released because its dependency `@rblocks/core` was updated.
## [0.20.1] - 2026-12-22

Released because its dependency `@rblocks/core` was updated.
## [0.20.0] - 2026-12-22

### 🚀 Features

- *(docs)* Add a changelog written from each release
- Check CSS module class names with the TypeScript content mapper
- *(next-integration)* Build the image with a deployment id and the Cloudflare SDK
- *(next)* Share revalidations and CDN purges between instances through Redis
- *(next)* Purge the CDN at start only while a release rolls out, when Redis tracks it
- *(next)* Tag cached pages for Cloudflare and purge them when tags revalidate
- *(create)* Add features to existing sites, pass the npm token as a secret mount

### 🐛 Bug Fixes

- Type-check and build on TypeScript 7.1
- Start background spans in traces of their own, outside the request that queued them

### 🚜 Refactor

- Move the cache and CDN modules that don't depend on Next.js into core

### 🧪 Testing

- Run a deployment e2e with two instances, two releases and a fake CDN on kind

### ⚙️ Miscellaneous Tasks

- Update fallow to 3.59 and save the health baseline per function
## [0.19.1] - 2026-12-18

### 🐛 Bug Fixes

- Run containers on Node 26.15.1 without npm and scan images with Trivy, bump dependencies, migrate to fumadocs 17
## [0.19.0] - 2026-12-16

### 🚀 Features

- *(native-bridge)* Native drags a frame by its layer while the page follows
- *(native-bridge)* A shown camera waits for its page scale and names itself in a marker's layer

### 🐛 Bug Fixes

- *(native-bridge)* A shown camera draws the frames sharp without a page scale
- *(native-bridge)* The camera's root follows the document's scrolling
- *(native-bridge)* A camera's generation stays within what the marker's length carries

### 🚜 Refactor

- *(native-bridge)* A lifted frame keeps its layer until its own move puts it down
- *(native-bridge)* CSS alone holds the camera's root in the view, and camera.reset goes

### 📚 Documentation

- *(native-bridge)* Native moves the backdrop with its own camera
## [0.18.0] - 2026-12-15

### 🚀 Features

- *(native-bridge)* Export RemotePresence with the surfaces
- *(native-bridge)* Share and report pointers, and hold what others edit as the web editor does

### 🐛 Bug Fixes

- *(native-bridge)* Share no pointer while native reports it off the canvas
## [0.17.1] - 2026-12-11

### 🐛 Bug Fixes

- *(next)* The site revision moves with a component's default values

### 🚜 Refactor

- *(next)* The revision compares a component's default values once, as text
## [0.17.0] - 2026-12-11

### 🚀 Features

- *(native-bridge)* The page tells where a new component lands, at a point and in the outline
- *(native-bridge)* The site page draws batches of component previews for native to photograph
- *(native-bridge)* The page adds a component at a target or by the selection and lists what fits there

### 💼 Other

- Super-release 1.20.0 plans the release preview of a stacked pull request

### 🚜 Refactor

- *(native-bridge)* The component sheet's stylesheet holds no comment
- *(native-bridge)* The root target has one name, and insert targets check the type once
- *(native-bridge)* Only a preview without any height leaves its batch early
- *(native-bridge)* A preview that never shows leaves its batch after 200 ms
- *(native-bridge)* An insert and its options share one placement rule, and the command specs one demo
## [0.16.1] - 2026-12-10

### 🐛 Bug Fixes

- *(next)* Support Next 16.5 and bump to 16.5.1

### ⚙️ Miscellaneous Tasks

- Define dependency versions once in a pnpm catalog
- Bump msw to 3.0.9 and drop the worker patch
- *(backend)* Bump hocuspocus to 4.10.0 and drop the awareness ownership workaround
## [0.16.0] - 2026-12-05

### 🚀 Features

- *(native-bridge)* Site.describe names a text field's options, what a time field holds and the filter keys

### 🐛 Bug Fixes

- *(native-bridge)* Site.describe names an option by its value where its label fails to render
## [0.15.0] - 2026-11-29

### 🚀 Features

- *(native-bridge)* The native app shows a site page's preview settings
- *(native-bridge)* A value page edits the richtext fields of collection items
- *(next)* A revision of the site's code, pushed with the index spec and named in discovery and to the native page
- *(native-bridge)* A site surface for the page native keeps per session
- *(native-bridge)* Site, collections and CSV messages, and a site export that answers them without a page
- *(native-bridge)* Lookups and colors as their own messages, with the lookup's mode

### 🐛 Bug Fixes

- *(native-bridge)* The site page says it changed once a reload in place adds or drops its preview
- *(native-bridge)* What native asks right after hello is answered once the document is missing or failed
- *(native-bridge)* After a native drag the canvas hovers nothing until the pointer moves
- *(native-bridge)* The canvas outline follows a node a script moves
- *(native-bridge)* Native's first requests wait for handlers behind a Suspense boundary
- *(native-bridge)* What native sends right after hello waits for the page's handlers

### 🚜 Refactor

- *(native-bridge)* Native exits preview through the site page
- *(native-bridge)* The value and preview pages reuse the shared helpers

### 📚 Documentation

- *(native-bridge)* The overlay reporter's attribute timing lives in its doc

### ⚡ Performance

- *(native-bridge)* The canvas outline reports an animation once a frame and re-reads only nodes that start showing
## [0.14.2] - 2026-11-26

Released because its dependency `@rblocks/core` was updated.
## [0.14.1] - 2026-11-22

Released because its dependency `@rblocks/core` was updated.
## [0.14.0] - 2026-11-21

### 🚀 Features

- *(native-bridge)* Inspector.external names list items by id
## [0.13.0] - 2026-11-19

### 🚀 Features

- Per-client session handoff and configurable native client

### ⚙️ Miscellaneous Tasks

- Update fallow to 3.44, keep branch functions under the size limit
- Bump @rjsf to 6.11.1, drop --native-app-client-id
- Bumped better-auth to latest
## [0.12.2] - 2026-11-15

### 🐛 Bug Fixes

- Create skill dirs by default, pass down `loading` to tree within lookups
## [0.12.1] - 2026-11-15

Released because its dependency `@rblocks/core` was updated.
## [0.12.0] - 2026-11-14

### 🚀 Features

- *(native-bridge)* Resolve colors for native color fields

### 🐛 Bug Fixes

- Require zod 4.6.7
- *(core)* Update Tiptap to 3.34 and y-tiptap to 3.3

### ⚙️ Miscellaneous Tasks

- Run fallow 3.42 until the action verifies 3.43 on glibc
- Lock actions in actions.lock and update fallow to 3.43
## [0.11.0] - 2026-11-13

### 🚀 Features

- *(native-bridge)* The selected component's editor actions for native
- *(native-bridge)* Node copy, paste and command state
- *(native-bridge)* Multi-node commands and canvas drop queries

### 🐛 Bug Fixes

- *(native-bridge)* Reveal a node in the primary frame

### 🚜 Refactor

- *(native-bridge)* Reuse core's paste placement and snapshot decoding
- *(native-bridge)* One hit test per node query and shared drop rules

### ⚙️ Miscellaneous Tasks

- Fixed lint errors, bumped react-doctor
## [0.10.1] - 2026-11-11

### 🐛 Bug Fixes

- *(native-bridge)* Describe a node's external fields with its form
## [0.10.0] - 2026-11-11

### 🚀 Features

- *(native-bridge)* Text previews in the inspector's richtext placeholders
## [0.9.1] - 2026-11-08

Released because its dependency `@rblocks/core` was updated.
## [0.9.0] - 2026-11-07

### 🚀 Features

- *(native-bridge)* Stream the watched node's external fields and refresh them

### 🚜 Refactor

- *(native-bridge)* Mount the watched node's channels in one component
## [0.8.0] - 2026-11-06

### 🚀 Features

- *(native-bridge)* Lay the canvas out in a world the web view pans and zooms
## [0.7.0] - 2026-11-06

### 🚀 Features

- *(native-bridge)* Render the native canvas at the camera's resolution with the viewport scale

### 🐛 Bug Fixes

- *(native-bridge)* Ignore long presses while a field is edited
- *(native-bridge)* Measure the canvas at the scale WebKit shows it
- *(native-bridge)* Reset the viewport scale before dropping it and keep pointer and press points in web view coordinates

### 🚜 Refactor

- *(native-bridge)* Keep native's camera in the canvas store and derive the CSS transform
## [0.6.1] - 2026-11-05

### 🐛 Bug Fixes

- *(native-bridge)* Focus a long-pressed field within the touch and select the word there
## [0.6.0] - 2026-11-05

### 🚀 Features

- *(native-bridge)* Edit canvas richtext with a long press on touch

### 🐛 Bug Fixes

- *(native-bridge)* End long presses cleanly and hint hover only where editing works
- *(native-bridge)* Hint no richtext field while native pauses hover
## [0.5.1] - 2026-11-05

### 🐛 Bug Fixes

- *(native-bridge)* Keep later route.opens from postponing the no-routes refusal
- *(native-bridge)* Refuse a route.open no routes show within a few seconds
- *(native-bridge)* Render the router the route requests hold and serve a new one once it ends
- *(native-bridge)* Refuse the held route requests a failed navigation superseded
- *(core)* Join each room in a session of its own
- *(core)* Leave a room at once and rejoin it once the server closed it
- *(native-bridge)* Keep route openings across a remount and report a route that throws
- *(native-bridge)* Say hello once when the session's effects mount again
- *(native-bridge)* Fit the native camera like the web editor's Reset View

### 🚜 Refactor

- *(native-bridge)* Split the route requests and the hello handshake into smaller units
- *(native-bridge)* Derive the failed session status from the in-memory one
- *(native-bridge)* Keep one router for the session
- *(native-bridge)* Say hello once per runtime
- *(native-bridge)* Leave frame channels to their owners

### 🎨 Styling

- *(native-bridge)* Name the richtext surface's values as custom properties
## [0.5.0] - 2026-11-04

### 🚀 Features

- *(native-bridge)* Place, edit and caption richtext asset blocks from native
- *(native-bridge)* Describe and validate asset metadata for native

### 🐛 Bug Fixes

- *(native-bridge)* Clear the client group once naming stops
- *(native-bridge)* Describe asset metadata on the richtext surface
- *(native-bridge)* Keep native asset edits to the field's options

### 🚜 Refactor

- *(native-bridge)* Answer asset metadata the same way on both surfaces
- *(native-bridge)* Hand every attached richtext editor its asset options
- *(native-bridge)* Build native asset edits on core's image edit helpers
## [0.4.0] - 2026-11-04

### 🚀 Features

- *(native-bridge)* Open native's routes in place in one page
- *(native-bridge)* Add route.open and the navigation capability
- *(native-bridge)* Count the pages of one native editor as one client
- *(native-bridge)* Style the full screen richtext editor on its own

### 🐛 Bug Fixes

- *(native-bridge)* Send no outline icons after the outline unmounted
- *(native-bridge)* Hold early route.open and answer once the route rendered
- *(native-bridge)* Start each opened route with route.opened

### 🚜 Refactor

- *(native-bridge)* Derive the route's query from one table
- *(native-bridge)* Announce navigation from the page's options
- *(native-bridge)* Keep NativeRoute internal to the navigation module
## [0.3.1] - 2026-11-03

### 🐛 Bug Fixes

- *(native-bridge)* Keep the protocol at 1.0
## [0.3.0] - 2026-11-03

### 🚀 Features

- *(native-bridge)* Stream presence, outline and in-place editing only when announced
- *(native-bridge)* Order inspector values after native's updates
- *(native-bridge)* Post envelopes to native as JSON text, protocol 2.0
- *(native-bridge)* Report whether the edited selection is a caret and focused
- *(native-bridge)* Describe a component's form without a document
- *(native-bridge)* Export the native language and route params from surfaces

### 🐛 Bug Fixes

- *(native-bridge)* Keep the fit margin constant on screen
- *(native-bridge)* Keep canvas frames in the accessibility tree
- *(native-bridge)* Report frame rects at viewport size

### 💼 Other

- *(native-bridge)* Move lucide-react to dev dependencies

### ⚡ Performance

- *(native-bridge)* Listen to pointer events passively
## [0.2.0] - 2026-11-03

### 🚀 Features

- *(native-bridge)* Leave the canvas backdrop to native
- *(native-bridge)* Announce presence and the described locale
- *(native-bridge)* Announce richtext and inspector
- *(native-bridge)* Add the inspector
- *(native-bridge)* Add the full screen richtext surface
- *(native-bridge)* Edit richtext in place on the canvas
- *(native-bridge)* Native renews a session the server refused
- *(native-bridge)* Render in the language native configures
- *(native-bridge)* Locales, time zone and session renewal in the protocol
- *(native-bridge)* Presence on the canvas surface
- *(native-bridge)* Canvas surface on the native page
- *(native-bridge)* Canvas, selection, overlay, node commands and outline
- *(next)* Native page, discovery document and well-known rewrites
- *(native-bridge)* Bridge session and native page shell
- *(native-bridge)* Transport, dispatcher and frame scheduler
- *(native-bridge)* Generated protocol schema and fixtures
- *(native-bridge)* Protocol messages and envelope
- *(native-bridge)* Package skeleton

### 🐛 Bug Fixes

- *(native-bridge)* Ignore the double click a double tap emulates
- *(core)* Write nothing for a form change without a field path
- Reject bridge requests after a failed hello and settle failed renewals
- *(native-bridge)* Hit test symbols by the ydoc guid
- *(core)* Editing presence withdraws its claims on dispose

### 💼 Other

- Next apps take the formatjs plugin from the root
- Resolve the swc plugins from the root

### 🚜 Refactor

- *(native-bridge)* Drop the unused frame scheduler resend
- *(native-bridge)* Small simplifications
- *(native-bridge)* Reuse core richtext helpers
- *(native-bridge)* Mark remote edits like the web editor
- *(native-bridge)* Answer lookups through the core lookup client
- *(native-bridge)* Stream inspector values through core form sessions
- *(native-bridge)* Name fields by index path on the wire
- *(native-bridge)* Slim the surfaces entry and drop unused bits
- Drop checks and node commands from core
- Outline labels and icons from core
- *(native-bridge)* One page descriptor for hello and discovery
- Split provider props in one place
- *(native-bridge)* Report presence from the room, claim nothing

### ⚡ Performance

- *(native-bridge)* Share the hover hit test and frame reads
- *(native-bridge)* Sign in and connect before native answers hello
- *(native-bridge)* Zoom the dot grid without repainting it
- *(native-bridge)* Read frames only after their layout changed
- *(native-bridge)* Outline icons once, rendered lazily, labels on change
- *(native-bridge)* Pan the dot grid on the compositor

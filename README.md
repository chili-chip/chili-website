# chili-website

Source of [chilichip.eu](https://chilichip.eu): the blog, the docs and the game pages. It is a [Hugo](https://gohugo.io) site using the [Blowfish](https://blowfish.page) theme.

## Requirements

- **Hugo 0.172.3.** CI builds with 0.172.3 (`.github/workflows/pages.yml`). The lower bound comes from `config/_default/module.toml` (`min = "0.169.0"`), the upper bound from the pinned Blowfish theme v3.13.0 (`max = "0.172.3"` in `themes/blowfish/config.toml`); outside that range Hugo warns that the theme is not compatible, and an older Hugo fails to build it. A Dependabot update of the theme can need a newer Hugo: raise both in the same pull request. Get it from the [Hugo releases page](https://github.com/gohugoio/hugo/releases) (`hugo_0.172.3_*`; in this version the `hugo_extended_*` file is the same archive, and `hugo version` no longer prints `+extended`), or see [Install Hugo](https://gohugo.io/installation/).
- **Git**, to fetch the theme submodule.
- **Node.js 26 with npm 12** (as CI: `npm install --global npm@12`; CI takes the exact version from `ci/npm/package-lock.json`, which Dependabot keeps current). `npm ci` installs three.js, which Hugo bundles into the 3D devices on the landing page and the product pages, and the tools that build the console model. Without it the build fails. `.npmrc` sets `min-release-age=7`: `npm install` skips versions published less than 7 days ago, as Dependabot does, and `npm ci` is not affected. For an urgent security fix run `npm install <package> --min-release-age=0`.

## Run locally

```sh
git clone https://github.com/chili-chip/chili-website.git
cd chili-website
git submodule update --init   # fetches themes/blowfish
npm ci                        # installs three.js for the landing page
npm run dev                   # same as: hugo server --minify -D -E -F
```

Open http://localhost:1313. The server reloads when you save a file. `-D -E -F` also shows drafts, expired and future-dated pages, so you can preview a post before it is published.

To check a production build the same way CI does:

```sh
hugo -d ./public --baseURL https://chilichip.eu
```

If the build fails with a theme error, the submodule is missing or out of date: run `git submodule update --init` again.

## How the content is organised

| Path | What lives there |
| --- | --- |
| `content/_index.md` | The landing page copy in its front matter: first screen, the three devices, sizes, section titles. Its games and blog posts come from `content/games/` and `content/posts/`. See [Landing page](#landing-page). |
| `content/posts/<slug>/index.md` | Blog posts. Images sit next to `index.md` in the same folder (`featured.png` is the cover). Set `authors: ["<id>"]` in the front matter; ids are files in `data/authors/`. Always name a person: the site-wide "chilichip" author box is off (`showAuthor = false` in `params.toml`), so a post without `authors` has no byline. Set `ai: [...]` to what generative AI made or helped make (`art`, `sound`, `text`, `code`); a post with any of them shows *Written with AI help, edited by …* under its title, linked to the [How we use AI](content/ai/index.md) page (`layouts/partials/ai-use-note.html`). Leave it empty when no AI was used. |
| `content/docs/` | Documentation: the `/docs/` hub page, which links the MkDocs sites (console SDK, game SDK, creator, CLI, citsy), and the console pages in `vgc-zero/` (they set `authors` like posts). |
| `content/about/index.md` | The About page: who we are and a short bio per team member. Linked from the top menu and the footer (`menus.en.toml`). Team members are cards made with the `team` and `team-member` shortcodes; add a new one there and in `data/authors/`. Pass `image="img/authors/<id>.jpg"` to show a photo instead of initials. |
| `content/privacy/index.md` | The Privacy page: what the visit statistics collect. Linked from the footer. Change it together with [Visit statistics](#visit-statistics). |
| `content/credits/index.md` | The Credits page: the people and projects behind the open source software, fonts, music and art we use. Linked from the footer. Add a row when a project starts using someone else's work. |
| `content/music-player/index.md` | The music player landing page. All copy, specs and the project status are in its front matter; see [Music player page](#music-player-page). |
| `content/sequencer/index.md` | The sequencer landing page, made the same way; see [Sequencer page](#sequencer-page). |
| `content/games/<game>/index.md` | One page per game. Set `authors: ["<id>"]` like on posts; it shows an author box and lists the game on the author's page. The playable web build is embedded with the `game-iframe` shortcode (below). |
| `data/authors/<id>.json` | Post authors (name, bio, `image`, links), see [Blowfish: Multiple Authors](https://blowfish.page/docs/multi-author/). `image` is a path under `assets/`: put a square photo (512×512 JPEG, no EXIF/GPS data) in `assets/img/authors/<id>.jpg`. Hugo crops it to the round avatar. |
| `layouts/shortcodes/` | Our own shortcodes: `game-iframe`, `screenshot`, `team` and `team-member` (About page cards). |
| `archetypes/` | Templates used by `hugo new`. |
| `config/_default/` | Site config: `hugo.toml` (base URL, taxonomies, outputs), `params.toml` (theme options), `languages.en.toml` (site title, description, site-wide author), `menus.en.toml`, `markup.toml` (Markdown and syntax highlighting), `module.toml` (supported Hugo version). |
| `assets/` | Files Hugo processes: `img/` (logo, `social.jpg` share image, `authors/` photos), `icons/` (extra [Font Awesome Free](https://fontawesome.com/search?ic=free) 6.7.2 icons, CC BY 4.0, the same set Blowfish ships; add one by downloading its SVG from `@fortawesome/fontawesome-free/svgs/` and giving the `<path>` `fill="currentColor"`), `css/custom.css` (site styles) and `js/` (`game-iframe-focus.js`). |
| `static/` | Files copied to the site as they are: favicons and app icons. |

New post:

```sh
hugo new content posts/my-post/index.md
```

Embed a game (its web build is usually hosted on GitHub Pages of the game's repository):

```md
{{< game-iframe url="https://snek-game.chilichip.eu/" width="600" height="600" title="Snek" >}}
```

## Landing page

`/` shows all three devices: the console, the sequencer and the music player. They are in one 3D view that stays on the screen while the page scrolls under it. Each device flies to the place the page keeps for it. Visitors can turn the devices and press their keys, and the real software runs.

![The landing page](assets/img/social.jpg)

| File | What it does |
| --- | --- |
| `content/_index.md` | All copy. `devices` holds the name, text, facts and size in mm of each device. |
| `layouts/partials/home/custom.html` | The page. `slot.html` next to it is the place of one device. |
| `assets/css/home.css` | Styles, on top of `product-page.css`. Move or resize a `.hm-slot` here and the 3D device follows. |
| `assets/js/home/stage.js` | The 3D view: loads the models, turns them, finds the key under a finger. |
| `assets/js/home/place.js` | Where a device is between two places. Tested by `place.test.mjs`. |
| `assets/js/home/index.js` | Screens, sound and buttons. Only one device plays at a time, and all go quiet when they are out of view. |
| `static/home/` | Recorded screens, from `npm run home:screens`. |
| `assets/img/home/` | Still pictures of the devices, from `npm run home:stills` (needs `npm run dev`). Shown until the 3D is ready and when WebGL is off. |

```mermaid
flowchart LR
  open[Page opens] --> models[Three models, 0.8 MB]
  open --> loop[Sequencer firmware, 78 KB,<br>runs without sound]
  open --> clips[Recorded screens of the<br>console and the player]
  press((Key press)) -->|sequencer| sound[Sound on]
  press -->|console| os[chili OS and games load]
  press -->|music player| jam[Player firmware and songs load]
```

The console and the music player load their real software only when someone uses them, because it is several MB.

## Console 3D model

`static/models/console.glb` is the bare board of the console. No page shows it now: the landing page and `/console/` use the console in its case ([Console page](#console-page)). It is built from a released board of [vgc-zero-hardware](https://github.com/chili-chip/vgc-zero-hardware). Nobody edits it by hand.

```sh
npm run model:build -- v3.0.0   # a release tag, never a branch
npm run model:posters           # still images for devices without WebGL
npm test                        # checks module names and the size budget
```

```mermaid
flowchart LR
  tag[hardware release tag] --> fetch[vgc-zero.glb + .kicad_pcb at the tag]
  fetch --> names[name one node per module]
  names --> opt[simplify, quantize, meshopt]
  opt --> glb[static/models/console.glb]
  glb --> posters[assets/img/console/poster-*.png]
```

| File | What it is |
| --- | --- |
| `scripts/console-model/build.mjs` | Fetches the KiCad export and PCB at the tag, names the modules, compresses the meshes. Writes `static/models/console.glb` and `console.json` (tag, size, KiCad reference of each module). |
| `scripts/console-model/modules.mjs` | Which footprint is which module. The node names are a contract with the page. |
| `assets/js/console-model.js` | Loads the model in the browser: parts by name, the screen, `explode()`. |
| `scripts/console-model/posters.mjs` | Renders the assembled and exploded stills with headless Chromium (`npx playwright install chromium` once, or set `CHROMIUM_PATH`). |

Node names in the model:

| Node | Part | KiCad (v3.0.0) |
| --- | --- | --- |
| `display` | display module | U4 |
| `buttons` | buttons module | U5 |
| `brain` | RP2350-Plus | U1 |
| `audio` | audio module | U2 |
| `radio` | radio module | U3 |
| `utility` | utility module | U6 |
| `battery` | LiPo battery | BT1 |
| `board` | main board and small parts | |

The model has no normals; the page uses flat shading. The budget is 600 KB (v3.0.0: 345 KB, from a 12 MB KiCad export). `npm test` fails if a module is missing or the file is over budget.

## Product pages

`/console/`, `/music-player/` and `/sequencer/` are landing pages for things we are designing. They share their look and their 3D stage, and each adds its own demo:

| File | What it does |
| --- | --- |
| `assets/css/product-page.css` | Shared styles, from the [chilichip design system](https://github.com/chili-chip/chilichip-brand). Fonts are in `static/fonts/` (SIL OFL). |
| `assets/js/product-page/stage.js` | The 3D scene: poses, opened view, colours and key lights. Keys can be held, several at once, the wheel turns and clicks, and switches slide. Each page describes its model in a `model.js`. |
| `assets/js/product-page/play.js` | The full-screen view. The button in the corner of the model is in `layouts/partials/product-page/full-button.html`. |
| `assets/js/product-page/scroll.js` | Tells the page which step is in view. |
| `layouts/partials/product-page/` | Styles, colour choice, and the end of the page (specs, status, questions, call to action). |

## Console page

`/console/` is the console's landing page. Its 3D console runs the real chili OS and games, built for the browser from [32blit-sdk](https://github.com/chili-chip/32blit-sdk) and the game repositories. Every button works as on the console: Select opens the system menu in a game, holding it quits to home, and holding Start for 2 s puts it to sleep.

![The console page](content/console/featured.png)

| File | What it does |
| --- | --- |
| `content/console/index.md` | All copy. Update `specs`, `status` and `faq` here as the project moves. |
| `layouts/console/single.html` | The page. |
| `assets/css/console.css` | The buttons on the page and the keyboard table. |
| `assets/js/console/web-console.js` | Runs the OS and the games, each as its own WebAssembly module, and draws the screen. |
| `assets/js/console/power.js`, `screen.js` | Sleep and wake timing, and scaling to the 2.0" screen. Tested by `console.test.mjs`. |
| `assets/js/console/model.js` | Poses of the 3D model, and how far each part moves in the opened view. |
| `static/models/console-case.glb` | The model, from `npm run case:build` (`scripts/console-case/`, a copy of the case design round the real board). Checked by `case.test.mjs`. |
| `static/console/web/` | The OS, the games and `games.json`, from `scripts/console-web/build.sh`. |

```mermaid
flowchart LR
  sdk[32blit-sdk: vgc-os] --> build[scripts/console-web/build.sh]
  games[game repos] --> build
  build --> web[static/console/web/]
  web --> page[assets/js/console/web-console.js]
  kicad[chilichip-console-hardware] --> export[kicad-export.sh] --> board[board.mjs] --> boardglb[scripts/console-case/board.glb]
  boardglb --> glb
  case[scripts/console-case/scene.js] --> glb[static/models/console-case.glb]
  glb --> page
```

### The 3D model

The model is the case design with the real board inside. Every electrical part on the board is its own object, named by its reference in the board design (U1, C3, J2 and so on). The opened view ("Look inside") pulls the parts apart:

![The opened view](scripts/console-case/exploded.png)

| Part | Moves (mm) | Where it comes from |
| --- | --- | --- |
| `shell_front`, `shell_back`, `screws`, keys | 58, -50, -64, 46 | `scene.js`, the case design |
| `screen`, `display` | 34 | the 2.0" panel on its frame, with the flex cable to J3 (`export.html`) |
| `pads` | 22 | the rubber button pads (`export.html`) |
| `board` | 0 | `pcb` and one node per part, from the KiCad design (`board.glb`) |
| U1, C3, ... | 7 to 17, or -7 to -17 | each part leaves its own side of the board, the middle ones furthest. The distance is in the GLB (`extras.open`). |
| `battery`, `speaker` | -27, -40 | the 502540 cell, and a 15 x 11 x 3 mm speaker standing on its edge in the chin, with their leads to J2 and J4 (`export.html`) |

The board comes from [chilichip-console-hardware](https://github.com/chili-chip/chilichip-console-hardware) (PR 19, merged; the parts and positions are the same as at commit `34a8162`). When the board changes, rebuild it. You need Docker and Playwright's Chromium:

```sh
scripts/console-case/kicad-export.sh ../chilichip-console-hardware /tmp/board.glb   # KiCad's 3D export, in Docker
npm run board:build -- /tmp/board.glb   # scripts/console-case/board.glb: parts simplified, copper and silk baked into a texture
npm run case:build                      # static/models/console-case.glb
npm test                                # case.test.mjs checks the parts, the labels and the 600 KB budget
```

Four parts have no 3D model in KiCad's library: the RP2350 (QFN-60), the MAX98357A (TQFN-16), the USB-C socket and the two small push buttons. `kicad-export.sh` uses a model of the same size and shape for each. The KiCad battery model is the old 8 mm cell, so the 5 mm cell is drawn in `export.html` instead. The motion sensor, rumble motor, clock and radio (U8, U9, U10, M1, C60 to C66, R60, U7, C50, C51, R50 and R51) are not fitted on the launch console, so `export.html` leaves them out (`NOT_FITTED`).

To update the games or the OS, activate the Emscripten SDK, install the 32blit tools (`pip install 32blit`) and run `scripts/console-web/build.sh`. Add a game by adding its repository to the list at the top of the script and its name to `steps` in `content/console/index.md`. How the OS and the page talk is in the SDK docs: [The console in a web page](https://sdk.chilichip.eu/guides/web-console/).

## Music player page

`/music-player/` shows the pocket music player we are designing. "Chili Jam" is a working name. The 3D model is a 1:1 working copy: it runs the player's real firmware, so every key, menu, setting and sound works.

![The music player page](content/music-player/featured.png)

| File | What it does |
| --- | --- |
| `content/music-player/index.md` | All copy. Update `specs`, `status` and `faq` here as the project moves. |
| `layouts/music-player/single.html` | The page. |
| `assets/css/music-player.css` | The size drawing and the card calculator. |
| `assets/js/music-player/firmware/` | The player's real firmware as WebAssembly, from the [`chili-jam`](https://github.com/chili-chip/chili-jam) repo (`firmware/web/`). Copied as is: change it there, not here. |
| `assets/js/music-player/demo.js` | What is on the memory card and on the pretend server, and the page's shortcuts. `demo.test.mjs` runs against the real firmware. |
| `assets/js/music-player/index.js` | Connects the firmware to the 3D model and to the buttons on the page. |
| `assets/js/music-player/model.js` | Poses, opened view and colours of the 3D model. |
| `static/music-player/` | The six demo songs (Opus) and three covers. |
| `static/models/music-player.glb` | The model. |

```mermaid
flowchart LR
  keys[Keys, wheel and lock on the model,<br>or buttons on the page] --> firmware[firmware/<br>WebAssembly]
  card[(Memory card:<br>demo songs, visitor's own files)] <--> firmware
  server[Pretend Jellyfin server] -->|sync| firmware
  firmware -->|screen, backlight| stage[stage.js]
  firmware --> speaker((Sound))
```

**What is made up:** the music server is inside the page, so nothing is sent anywhere, and visitors can't enter a server or a password. The battery is always at 80%. Bluetooth headphones are pretend too, and a volume step is smaller than on the device. Songs that visitors add stay in the tab and are gone after a reload.

**A new firmware build:** [build it](https://github.com/chili-chip/chili-jam/blob/main/docs/firmware/web.md), copy `chili-jam.js`, `chili-jam.wasm`, `jam.js`, `speaker.js` and `server.js` into `assets/js/music-player/firmware/`, and run `npm test`.

**The demo songs** are written as notes in `tools/music-player-tunes/tunes.js`. To make the files again (needs Playwright and ffmpeg):

```sh
node tools/music-player-tunes/record.cjs
```

### Change the model

Replace `static/models/music-player.glb`. The page finds parts by name, so the file needs:

- **Axes:** front to +Z, up is +Y, body centred on the origin, real size in metres.
- **Nodes:** `shell_front`, `shell_back`, `display`, `screen`, `board`, `battery`, `clip`, `screw_1`, `screw_2`, `wheel` (origin on its axis), `hold`, `key_play`, `key_prev`, `key_next`, `key_back`, `key_heart`.
- **Materials that change colour:** `shell`, `keys`, `glyph`, `glyph_play`, `mark`.

Compress it first:

```sh
npx @gltf-transform/cli optimize in.glb static/models/music-player.glb --compress meshopt --flatten false --join false --instance false --palette false --simplify false
```

Then make new pictures: `content/music-player/player.png` (shown before the 3D loads and when WebGL is off) and `featured.png` (share image).

## Sequencer page

`/sequencer/` shows the keyring sequencer and sampler we are designing. "Chili Loop" is a working name. The 3D model is a 1:1 working copy of the toy: it runs the real firmware, so every key, combination, menu, light and sound works. Loops and recordings stay in the visitor's browser. Scrolling adds sounds, and visitors can record their own.

![The sequencer page](content/sequencer/featured.png)

| File | What it does |
| --- | --- |
| `content/sequencer/index.md` | All copy. Update `specs`, `status` and `faq` here as the project moves. |
| `layouts/sequencer/single.html` | The page. |
| `assets/css/sequencer.css` | The pattern grid and the controls. |
| `assets/js/sequencer/firmware/` | The toy's real firmware as WebAssembly, from the `chili-loop` project (`firmware/web/`). Copied as is: change it there, not here. |
| `assets/js/sequencer/controls.js` | Which keys are down. Lets a mouse, with its one finger, keep WRITE, TRACK and SHIFT down. |
| `assets/js/sequencer/toy.js` | What the page adds around the firmware: starter loops, the pattern grid and shared links. `toy.test.mjs` runs against the real firmware. |
| `assets/js/sequencer/loops.js` | The loops you can start from. |
| `assets/js/sequencer/samples.js` | The built-in samples, made in code. No sound files. |
| `assets/js/sequencer/midi.js`, `motion.js` | MIDI devices and the phone's motion sensor, when the visitor connects them. |
| `assets/js/sequencer/model.js` | Poses, opened view and colours of the 3D model. |
| `static/models/sequencer.glb` | The model. |

```mermaid
flowchart LR
  keys[Keys on the model,<br>buttons, keyboard] --> controls[controls.js] --> firmware[firmware/<br>WebAssembly]
  grid[Pattern grid,<br>shared link] <--> toy[toy.js] <--> firmware
  mic((Microphone)) --> firmware
  firmware <--> memory[(IndexedDB)]
  firmware -->|screen and key lights| stage[stage.js]
  firmware --> speaker((Sound))
```

The firmware decides what each key does. The page differs in one thing: a tap on SHIFT holds it until the next key.

**A new firmware build:** copy `chili-loop.js`, `chili-loop.wasm`, `loop.js`, `player.js` and `memory.js` into `assets/js/sequencer/firmware/` and run `npm test`.

**Shared links** look like `/sequencer/#loop=…`: a compressed [`.loop` file](https://github.com/chili-chip/chili-loop/blob/main/docs/firmware/loop-file.md) with all 16 patterns, sounds and settings. Recordings are not in the link. A shared loop is not saved, so it never replaces the visitor's own.

**What is made up:** the battery level (80%), and the sound of the small speaker, which is not imitated.

**The model** follows the same rules as the [music player's](#change-the-model). Its nodes are listed in `model.js`. The materials that change colour are `shell`, `panel`, `key`, `fn`, `label` and `mark`.

## Deploy

`.github/workflows/pages.yml` builds the site with Hugo 0.172.3 and deploys it to the `chili-website` Cloudflare Pages project with [Direct Upload](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/) (`cloudflare/wrangler-action`). `chilichip.eu` is the project's custom domain.

| Event | What happens | URL |
| --- | --- | --- |
| Push to `main` | Deploy to production | https://chilichip.eu |
| Pull request | Build, deploy a preview of the PR branch | shown under **Deployments** on the PR |
| Manual (`workflow_dispatch`) | Same as a push to `main` | https://chilichip.eu |

A failed build shows up as a failed **build** check on the PR. Previews are built with root-relative links, so they work on the preview hostname. Pull requests from forks and Dependabot get no secrets, so they only build.

```mermaid
flowchart LR
  push[push to main] --> build[build: hugo]
  pr[pull request] --> build
  build --> cf[deploy-cloudflare]
  cf -->|main| prod[chilichip.eu]
  cf -->|PR branch| prev[preview]
```

Images are served as they are (`disableImageOptimization` in `config/_default/params.toml`). Blowfish would upscale the game GIFs to 1200 px and make files over the 25 MiB Pages limit. Keep new images small before you add them.

### Setup (once, already done)

1. A Cloudflare API token with **Account > Cloudflare Pages > Edit** is the secret `CLOUDFLARE_API_TOKEN`, next to `CLOUDFLARE_ACCOUNT_ID`. Without them the Cloudflare deploy is skipped.
2. The `chili-website` Pages project has `main` as its production branch. To recreate it: `npx wrangler pages project create chili-website --production-branch=main`.
3. `chilichip.eu` is added under **Workers & Pages > chili-website > Custom domains** in the Cloudflare dashboard. Cloudflare manages its DNS record.

The site moved from GitHub Pages in [#69](https://github.com/chili-chip/chili-website/issues/69).

## Visit statistics

[Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/) counts the visits. The script loads only after the visitor chooses **Allow** in the consent banner; **visit statistics** in the footer reopens it.

| Part | Where |
| --- | --- |
| Choice, six-month expiry, production hosts only | `assets/js/consent/consent.js` (tests next to it) |
| Banner and footer button | `layouts/partials/extend-footer.html`, `assets/js/consent/main.js`, `.cc-consent` in `assets/css/custom.css` |

**Cloudflare must not add the script itself**, because that would skip the question. In Web Analytics the `chilichip.eu` site stays on *Enable with JS Snippet installation* ([options](https://developers.cloudflare.com/web-analytics/get-started/)). To check: `curl https://chilichip.eu` must not contain `cloudflareinsights`.

- **Where to look:** Cloudflare dashboard > **Analytics & Logs > Web Analytics** > `chilichip.eu`. Visits, pages, referring sites, countries, up to six months back. Only visitors who said yes are there. The platform reports to the same site, so filter by **Host**. The docs and games on subdomains have no banner and are not counted.
- **No UTM.** Cloudflare does not log query strings, so `?utm_source=…` is not visible. Use the referring site instead.

## Updating the theme

```sh
./update.sh
```

`update.sh` moves the `themes/blowfish` submodule to the latest commit of Blowfish's `main` branch and commits only that submodule pointer. It does not push. Before you push, check the new theme's Hugo range (`[module.hugoVersion]` in `themes/blowfish/config.toml`; a Blowfish bump has already required a newer Hugo once), run the production build above, and update the Hugo version in this README, `config/_default/module.toml` and `.github/workflows/pages.yml` if it changed. Then `git push`.

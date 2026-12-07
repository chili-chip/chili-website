# chili-website

Source of [chilichip.eu](https://chilichip.eu): the blog, the docs and the game pages. It is a [Hugo](https://gohugo.io) site using the [Blowfish](https://blowfish.page) theme.

## Requirements

- **Hugo extended 0.167.0.** CI builds with 0.167.0 (`.github/workflows/pages.yml`). The lower bound comes from `config/_default/module.toml` (`min = "0.167.0"`), the upper bound from the pinned Blowfish theme v3.9.0 (`max = "0.167.0"` in `themes/blowfish/config.toml`); outside that range Hugo warns that the theme is not compatible. Newer Hugo releases build the site too, but wait for a Blowfish release that supports them before moving CI. Get it from the [Hugo releases page](https://github.com/gohugoio/hugo/releases) (`hugo_extended_0.167.0_*`), or see [Install Hugo](https://gohugo.io/installation/). Check with `hugo version`: the output must contain `+extended`.
- **Git**, to fetch the theme submodule.
- **Node.js 26 with npm 12** (as CI: `npm install --global npm@12`; CI takes the exact version from `ci/npm/package-lock.json`, which Dependabot keeps current). `npm ci` installs three.js, which Hugo bundles into the 3D console on the landing page (`assets/js/console-stage.js`), and the tools that build the console model. Without it the build fails.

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
| `content/_index.md` | The landing page copy (hero, stats, products, steps, section titles) in its front matter. The page itself is `layouts/partials/home/custom.html`, styled by `assets/css/custom.css`; its games and blog posts come from `content/games/` and `content/posts/`. |
| `content/posts/<slug>/index.md` | Blog posts. Images sit next to `index.md` in the same folder (`featured.png` is the cover). Set `authors: ["<id>"]` in the front matter; ids are files in `data/authors/`. Always name a person: the site-wide "chilichip" author box is off (`showAuthor = false` in `params.toml`), so a post without `authors` has no byline. Set `ai: [...]` to what generative AI made or helped make (`art`, `sound`, `text`, `code`); a post with any of them shows *Written with AI help, edited by …* under its title, linked to the [How we use AI](content/ai/index.md) page (`layouts/partials/ai-use-note.html`). Leave it empty when no AI was used. |
| `content/docs/` | Documentation: the `/docs/` hub page, which links the MkDocs sites (console SDK, game SDK, creator, CLI, citsy), and the console pages in `vgc-zero/` (they set `authors` like posts). |
| `content/about/index.md` | The About page: who we are and a short bio per team member. Linked from the top menu and the footer (`menus.en.toml`). Team members are cards made with the `team` and `team-member` shortcodes; add a new one there and in `data/authors/`. Pass `image="img/authors/<id>.jpg"` to show a photo instead of initials. |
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

## Console 3D model

The 3D console on the landing page (and the coming console page, [#127](https://github.com/chili-chip/chili-website/issues/127)) is built from a released board of [vgc-zero-hardware](https://github.com/chili-chip/vgc-zero-hardware). Nobody edits it by hand.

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

The model has no normals; the page uses flat shading. The hero budget is 600 KB (v3.0.0: 345 KB, from a 12 MB KiCad export). `npm test` fails if a module is missing or the file is over budget.

## Deploy

`.github/workflows/pages.yml` builds the site with Hugo 0.167.0 extended and deploys it to the `chili-website` Cloudflare Pages project with [Direct Upload](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/) (`cloudflare/wrangler-action`). `chilichip.eu` is the project's custom domain.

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

## Updating the theme

```sh
./update.sh
```

`update.sh` moves the `themes/blowfish` submodule to the latest commit of Blowfish's `main` branch and commits only that submodule pointer. It does not push. Before you push, check the new theme's Hugo range (`[module.hugoVersion]` in `themes/blowfish/config.toml`; a Blowfish bump has already required a newer Hugo once), run the production build above, and update the Hugo version in this README, `config/_default/module.toml` and `.github/workflows/pages.yml` if it changed. Then `git push`.

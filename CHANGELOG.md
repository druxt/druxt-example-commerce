# Changelog

All notable changes to this starterkit.

**The version tracks Druxt, which is still pre-1.0** (`druxt` 0.26.0,
`druxt-site` 0.16.0). A starterkit numbered above the framework it
builds on would claim a stability neither has, so this stays on 0.x
until Druxt reaches 1.0.

While it does, the usual 0.x reading applies:

- **Minor** - anything that changes the setup you would follow, up to
  and including a Drupal major. Breaking changes are called out under
  their own heading; on 0.x the minor is where they live.
- **Patch** - fixes and dependency updates that leave the documented
  setup alone.

## Unreleased

- A shared cart that has been bought lets nobody else in. The shop asks Drupal
  before each join, as the news of the order can be lost with the page that had
  it. The others in a room read the cart again when someone comes back.
- Buttons, fields and cards have the thin, even outline they were designed with.
  Browsers had drawn a bevel on the buttons and fields, and no line on the cards
  or under the menu's current page.
- The row with the menu and the cart stays in view as a page scrolls, a little
  lower than at the top. A phone's search goes with the page, and a short window
  keeps its room. A link into a page stops below the row.
- A shop that was open while a new version was deployed no longer shows an empty
  page at the next link. It loads again where the visitor was going, with the
  cart as it was. The checkout stays as it is.
- The bar over the shop is the one every Druxt example has. **Try it** has five
  small changes to make, **Components** shows the code behind each part of a
  page, and an order's raw JSON:API opens again. Drupal had refused it, as the
  request left out the token that the order was placed with.
- Search engines and share cards read each page properly. Every page names its
  own address, title, description and picture, and products and posts carry
  structured data. The home page no longer names `/frontpage`, which did not
  exist. Each build writes `robots.txt`, `sitemap.xml`, `llms.txt` and
  `llms-full.txt`. The cart, checkout and orders ask not to be indexed.
- `/products` and `/frontpage`, Drupal's own names, redirect to the shop's
  pages.
- Shop together offers a second window where the shop runs in the visitor's own
  browser or computer, as on StackBlitz. The link and its QR code were no use
  to a phone there.
- `masterminds/html5` 2.15.1 and `email-validator` 4.0.7, which close ten
  security advisories. Drupal 11.5.1 still asks for an older html5, so
  `composer.json` names the new one until Drupal does.
- A manifest and a small screenshot, so the shop is listed with the other
  Druxt examples, and a browser test of the shop on its mock.
- Drupal core 11.4.15 and JSON:API Resources 1.10.0, for the security
  advisories SA-CORE-2026-020 and SA-CONTRIB-2026-0417.
- Drupal core 11.5.1. A patch to Recipe Installer Kit lets Commerce Kickstart
  install on it.
- Drupal Commerce 3.4.0, Commerce API 1.0.0-rc8 and Commerce Kickstart's demo
  content 1.3.1, with the contrib modules they bring along. With Simple OAuth
  6.1.5, `composer audit` reports no advisories.
- The hosted demo runs in one Lagoon environment, `main`: Drupal, and a
  storefront that generates from it when its container starts, then serves
  the generated site with Drupal's paths proxied on the same origin. Each
  deploy snapshots the fresh store, and a daily cron puts it back. The split
  `staging/` and `production/` frontend and backend environments are gone.
- Druxt 0.26.0 and axios 0.35, for the shop and the operator console. The
  npm `overrides` that held Druxt and Vue in place are gone, and so is the
  `druxt-site` patch, as its fix is in the release.
- The browser's forward button brings back the blog's second page. It changed
  the address and left the first page's posts.
- The products in a row on the front page are in the order an editor gave them.
- A Layout Builder block shows a change made in Drupal while the page is open. It
  tries again if Drupal does not answer at first, and a row of products that is
  emptied no longer keeps its old cards.
- A Layout Builder link works for an address on another site in the banner, and
  for a page picked by its title on a Drupal before 11.4.

## 0.3.0 (2026-08-21)

A full modernization: Drupal 11, a local backend that needs no Docker,
and a one-command install.

Breaking for anyone following the old setup, which on 0.x is what a
minor is for.

### Breaking changes

- Drupal 9 to **Drupal 11.4.5**, with Commerce Kickstart 5.1 and druxt
  on 1.2, both D11-compatible releases.
- The Gitpod configuration is gone, replaced by a dev container and CI.

### Features

- **One-command setup.** `npm install` on a fresh checkout provisions
  everything: frontend, Composer, and a local Drupal 11 backend with
  Commerce Kickstart and its demo content. The same pipeline is
  available as `npm run setup`.
- **A Docker-free local backend** in `drupal/.devtools/`: Composer
  install, a site install, the OAuth consumer, and a PHP built-in
  server, driven by `assemble`, `provision`, `start`, `stop` and `info`.
  PHP and Composer are the only requirements.
- **Dev container** support for VS Code, Codespaces and DevPod, which
  sets the site up on create.
- **[Lando](https://lando.dev) as a backend option** alongside DDEV, with
  `lando drupal-install` and `lando druxt-add-consumer` running the same
  scripts the DDEV commands do.
- **Lifecycle commands** through npm, `make` and `mise`, including
  `npm run drush -- <command>` proxied to whichever backend is
  configured, and `npm run xdebug` to restart the backend with step
  debugging.
- **Windows guidance**: the local backend cannot run there, so setup says
  so immediately and names the routes that do work, instead of failing
  part way through key generation.
- **A lint suite** - ESLint, Prettier, cspell, markdownlint, knip,
  commitlint and Vale - so the starterkit holds itself to the practices
  it demonstrates.

### Bug fixes

- JSON:API is proxied through Nuxt, so the client uses relative URLs and
  its requests stay same-origin instead of depending on CORS.
- Druxt modules moved from `buildModules` to `modules`. `buildModules`
  are not loaded by `nuxt start`, so the proxy and authentication
  registrations vanished in production while the dev server looked fine.
- The dev server moves to the next free port between 3000 and 3009 when
  3000 is taken, and prints which one it took. Nuxt's own fallback picks
  a random port, so everything that advertised the frontend URL pointed
  at the wrong place. A `PORT` you name is still yours - a busy one
  fails, rather than moving somewhere you did not ask for.
- Setup runs one at a time. A dev container attaches while its
  post-create setup is still installing, and a second setup started from
  that terminal corrupted `vendor/` and `node_modules/`.
- `composer install` retries: a transient registry error no longer ends
  a first run.
- The dev container no longer leaves Xdebug active, which made every
  `php` and `composer` call wait for a debugger.
- The patch descriptions no longer link to a merge request that resolves
  only on a private network. `npm run lint:private` fails the build on
  any tracked file that references one.
- The committed lock installs on PHP 8.3, the version the setup
  preflight accepts. `drupal/core-dev` pulled in `doctrine/instantiator`
  2.1.0, which requires PHP 8.4, so an 8.3 machine passed the preflight
  and then failed in Composer. core-dev is gone - nothing here runs
  phpunit, and it was 82 of the 273 locked packages - and
  `config.platform.php` now pins resolution to 8.3, so a later update
  cannot reintroduce the mismatch. The consumer-install CI job runs on
  8.3 so a pass means the documented minimum genuinely works.
- `npm install` stays green when the PHP on `PATH` is too old. The setup
  preflight rejects it with `process.exit`, which skips the catch that
  keeps installs passing, so a machine with PHP 8.2 failed `npm install`
  outright instead of getting the frontend-only fallback the missing-PHP
  case gets. postinstall now screens the version itself and steps aside
  with the version it found; `npm run setup` still fails loudly.

### Dependencies

- `drupal/druxt` `^1.3.1` and `drupal/decoupled_router` `^2.0`, locked at
  1.3.1 and 2.0.7. decoupled_router 2.0.7 gave
  `RouterPathTranslatorSubscriber::onPathTranslation()` a `: void` return
  type, and druxt 1.2.1 declared its three subscribers without one, so
  the container failed to rebuild: `drush cr` aborted, Drupal kept
  serving from the old container, and druxt's subscribers were silently
  absent. druxt 1.2.2 carried the fix
  ([#3618675](https://www.drupal.org/i/3618675)), so the hold below
  2.0.7 is gone. `^1.3.1` requires the release that also makes the exposed
  JSON:API resource list configurable at `/admin/config/services/druxt`
  behind an `administer druxt` permission
  ([#3309969](https://www.drupal.org/i/3309969)) and sets the CORS
  `allowedMethods` default, so cross-origin requests from a browser succeed.
  The floor is 1.3.1 rather than 1.3.0 because 1.3.0 fails with a fatal error when it is
  enabled on a site that already runs JSON:API.

### Known limitations

- Nuxt 2 and Node 16 are both end of life. This starterkit is pinned to
  them because Druxt targets Nuxt 2; the Nuxt 3 story is separate work.

## 0.2.0 (2022-09-16)

### Features

- Added an initial Layout Builder integration and bootstrap-vue.

### Bug fixes

- Added a Layout Builder JSON:API patch.
- Pinned dependencies so builds stopped drifting.

## 0.1.0 (2022-07-21)

The first version of the starterkit: Drupal 9 with Commerce
Kickstart and Nuxt 2, with DDEV and Gitpod for local development.

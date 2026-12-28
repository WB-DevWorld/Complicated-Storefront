# Development guide

**VERIFIED:** every command under "Start the shop" was run as written on 24 December 2026, on Linux with Node 22.

## You need

- Git, and Node 22.22 or newer (22.23.5 for the dashboard).
- pnpm, through Node's own `corepack enable`.
- Chrome or Chromium for the browser tests. If it isn't found, put its path in `CHROME`.
- Python 3 for the checks of the repository.
- Docker, only to rehearse a release or to run the real Medusa.

No key and no account is needed for anything on this page.

## Start the shop

```sh
git clone https://github.com/WB-DevWorld/Complicated-Storefront.git
cd Complicated-Storefront
corepack enable
pnpm install
```

In a first terminal, start the pretend Medusa that the tests use:

```sh
node -e 'import("./tests/web/medusa.mjs").then(({ medusa }) => medusa(4900, "http://pay.localhost:9922"))'
```

In a second one, start the shop with two made-up brands:

```sh
STOREFRONTS_FILE=config/test.json MEDUSA_URL=http://127.0.0.1:4900 \
NORTH_KEY=pk_north SOUTH_KEY=pk_south NORTH_EDGE_KEY=test-only SESSION_SECRET=test-only \
pnpm exec next dev -p 3100
```

Open `http://south.localhost:3100/gh/en`. The shop "north" lives under a path and expects the website in front of it, so use "south" by hand.

Good to know:

- `/healthz` answers 503 with "built without ASSET_ORIGIN" here. That is right: only a built app has it.
- `next dev` may write a block of its own into `AGENTS.md`. Put it back with `git checkout AGENTS.md`.
- To run it against a real Medusa, use that Medusa's address and publishable key. What each setting means is in [data and interfaces](../architecture/DATA-AND-INTERFACES.md#settings-of-the-servers).

The dashboard has its own steps: [dashboard/README.md](../../dashboard/README.md#running-it).

## Find your way

| Looking for | Folder |
|---|---|
| Pages and forms | `src/app/s/` |
| Which shop a request belongs to | `src/proxy.ts`, `src/lib/resolve.ts` |
| Everything about Medusa | `src/lib/medusa.ts` |
| Parts of a page, and designs | `src/components/` |
| What a shop record may hold | `src/settings/` |
| Words in English and French | `src/text/` |
| Search engines | `src/seo/` |
| Pictures, installed app | `src/media/`, `src/pwa/` |
| Sign-in | `src/auth/` |
| Dashboard | `dashboard/src/` |
| Back end, on no server yet | `backend/src/` ([how](../../backend/README.md)) |
| Releases | `deploy/`, `edge/`, `.github/workflows/` |

[Architecture](../architecture/ARCHITECTURE.md) shows how they work together. [Areas and owners](../architecture/AREAS-AND-OWNERS.md) has the rules between them.

## How we write code

What the code does today, so that new code looks the same. No tool enforces the style. The types, the tests and the reviewer do.

- **TypeScript in strict mode.** Data from outside is checked with zod before use.
- **No semicolons, double quotes, two spaces,** and short functions with names from the subject: `settle`, `keep`, `sellerFor`.
- **A comment says why,** not what. The most useful ones here explain an odd setting or an order of steps.
- **Pages are drawn on the server.** Use a browser component only for something a form or a link can't do.
- **Errors:** never swallow one silently. Either the page goes on without that part and one JSON line is logged, or the customer reads a plain sentence.
- **Never log** a name, email, address, key or cookie.
- **Words** go in `src/text/`, in both languages. A missing one is a type error.
- **No brand** in `src/`. A test fails on it.
- **A new package** needs a reason in the pull request. Prefer a few lines of our own to a package for one function.

Names of commits and pull requests are plain sentences that say what changes for the reader: "Never lose a payment when the basket changes". We don't use prefixes such as `feat:`.

## Packages

- Versions are exact in the lock files, and the checks install with `--frozen-lockfile`.
- The shop and the dashboard are two apps with two lock files. The dashboard imports the shop's rules from `src/`, so keep `next`, `react`, `zod` and `countries-list` on the same version in both.
- `pnpm audit --prod --audit-level high` fails the checks for a known high-risk fault. The dashboard's `package.json` holds three overrides made for that reason. Remove one when the package above it has moved on.
- The dashboard's letters are files in `dashboard/src/fonts/`, with their licence (SIL Open Font License), so its build needs no connection. The shop's build still fetches its fonts from Google (`src/components/fonts.ts`).
- To update: change the version, `pnpm install`, run the tests, and read the package's notes for a major version.

Main packages: Next.js, React, zod (rules for data), jose (signatures), sharp (pictures), countries-list. For tests: Vitest, playwright-core, axe-core. For the dashboard: Payload.

## What runs by itself

| Workflow | When | Does |
|---|---|---|
| `documents.yml` | Changes to documents, in pull requests and on `main` | The quick checks: documents, nothing private. Enough when nothing else changes: then it also says so to [the lock on `main`](#the-lock-on-main) |
| `checks.yml` | Changes to more than documents, in pull requests and on `main` | Five jobs: `checks` (documents, nothing private), `shop`, `iphone`, `real-medusa`, `dashboard` |
| `firefox.yml` | Every night after a day with changes, by hand, and in a pull request that changes this file | The shop in Firefox. No release waits for it |
| `backend.yml` | Changes to `backend/`, and to what it shares with the shop. `checks.yml` runs too | Types, build and tests of the back end |
| `code-scan.yml` | Every night on `main`, and by hand | GitHub's CodeQL reads the code for known kinds of weakness. Findings: **Security**, **Code scanning**, only for people who may write here. Never copy one into an issue or a pull request |
| `copies.yml` | Changes to `recovery/` | Builds the image for [copies elsewhere](../operations/RECOVERY.md), loses a server and brings it back. On `main` it publishes the image |
| `servers.yml` | Changes to `recovery/servers/` | Checks and plans [servers in code](../operations/RECOVERY.md#servers-in-code) with made-up providers. It has no keys and rents nothing |
| `release-rehearsal.yml`, `dashboard-rehearsal.yml` | Pull requests that touch images, releases or records. The dashboard's also every month | A whole release with the real image. The dashboard's then loses a server and builds it again from a copy |
| `release.yml`, `release-dashboard.yml` | After green checks on `main` | Images, rehearsal, staging |
| `release-production.yml`, `path-switch.yml` | By hand, with the owner's yes | Production; `/intl` on or off |
| `payments.yml` | By hand, any time | Closes payment within minutes; opens it again |
| `alarm.yml` | By hand | Puts the alarm that rings a phone on Cloudflare, or takes it off |
| `before-opening.yml` | By hand | Can every product be sold; many visitors at once on a closed production |
| `live-check.yml` | Planned every hour; GitHub ran it 5 times in the 24 hours to 27 December 2026. Switched off since 27 December 2026, 20:03 UTC | Reads the online shops from outside |
| `search-engines.yml` | Every hour, and at night | Tells search engines what changed; reads the shop as they do |

What each test proves: [testing](TESTING.md). How a release works: [hosting](../runbooks/HOSTING.md).

## The lock on main

`.github/rulesets/main.json` holds the rule for GitHub: `main` changes only through a pull request whose five jobs of `checks.yml` are green on its newest commit, and nobody can delete it or rewrite its history. **Not switched on yet on 28 December 2026:** the owner imports it.

- Nobody has to approve, and a pull request needn't hold the newest `main`. So work side by side goes on as before.
- When only documents changed, `documents.yml` gives the five names a green mark itself. When it can't tell, the pull request stays shut.
- `backend`, `rehearsal` and `copies` run only for some changes, so the lock can't wait for them. **Look at them yourself before merging.**
- A new or renamed job in `checks.yml` has to be changed in the rule too: `tests/test_main_lock.py` says so, and the owner then changes it on GitHub.
- **To switch it on** (owner, two minutes): **Settings**, **Rules**, **Rulesets**, **New ruleset**, **Import a ruleset**, choose the file, **Create**. The same page disables it in an emergency.
- **GitHub's scans** (owner): **Settings**, **Advanced Security**: enable Dependabot alerts, Secret Protection with push protection, and private vulnerability reporting. They cost nothing for a public repository.

## When something doesn't work

| You see | Because | Do |
|---|---|---|
| `STOREFRONTS_FILE is not set`, or another name | A setting is missing | Set it as above |
| `Page not found` in plain text | No shop has this host name and path, or the country is unknown | Compare the address with `hosts` and `publicPath` in the record |
| You are sent to another address | The shop has an edge key and the request came without it | Use "south", or send the header `x-edge-key` |
| `This form was not sent from the shop` | The form's origin isn't the record's `publicOrigin` | Open the shop at its public address |
| Every page is 404 in a container | `HOSTNAME` is 127.0.0.1 | `HOSTNAME=0.0.0.0` |
| A page without styles | Built without `ASSET_ORIGIN`, or with another shop's | Build again with the app's own address |
| `The app did not start` in a browser test | A port is taken, there is no build, or the network is cut off, `localhost` included | One suite at a time; `ASSET_ORIGIN=http://north-host.localhost:3100 pnpm build` |
| Two suites disturb each other | They use fixed ports | Run them one after the other |
| `next build` behaves like development | `NODE_ENV` is set in your terminal | `unset NODE_ENV` |
| `AGENTS.md` changed by itself | `next dev` | `git checkout AGENTS.md` |
| The check refuses a file that isn't text | Often a local database's file | Run databases outside the repository |
| The check of documents fails | A link, a file name or the index | [What it says, what to do](../../DOCUMENTATION_MAINTENANCE.md#what-the-machine-checks) |

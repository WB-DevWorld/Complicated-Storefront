# Complicated-Storefront

One installable Next.js storefront (PWA) that serves many brands. An operator sets up each shop's web address, branding and content from a dashboard, with no code change and no separate deployment. It sells through the existing [Medusa backend](https://github.com/WB-DevWorld/CETECH_Medusa), with sign-in through [AccessLobby](https://github.com/WB-DevWorld/AccessLobby). The first shop is meant to be hosted at `intl.cetechbpa.com` and reached at `cetechbpa.com/intl`.

**Online on staging since 24 December 2026, not open to customers.** It covers choosing a country, products, quantity prices, basket, checkout, the return from payment and the order page. The owner asked on 24 December 2026 for the CETECH shop, and decided on 27 December that it opens in January 2028, together with the platform: [what we need from each team](docs/plan/REQUESTS-TO-TEAMS.md), [how the shop is opened](docs/plan/OPENING-THE-CETECH-SHOP.md), [what must pass first](docs/plan/PASS-MARKS.md).

**Status:** [live copy](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/LAUNCH-STATUS.md), renewed often. The copy on `main` is only as new as the last merge.

**All documents:** [PROJECT_KNOWLEDGE_INDEX.md](PROJECT_KNOWLEDGE_INDEX.md).

This repository is public. No secrets, server addresses, personal names or business figures belong in it. Rules for working here: [AGENTS.md](AGENTS.md).

**Before planning or building,** read the [lessons from the other teams](docs/lessons/README.md). Advice, not decisions.

## How it works

- A shop is a record in [`config/`](config), found from the host name and path of the request ([`resolve.ts`](src/lib/resolve.ts)). Adding one needs no code. The [operator dashboard](dashboard/README.md) can publish changes over these files; it runs on staging, and in no production.
- An address is `<shop>/<country>/<language>`, such as `/intl/gh/en`. Without a country there is only a page for choosing one.
- Products, prices, baskets, delivery, tax and orders are read from Medusa on every request. The app stores none of them.
- The basket and the order a browser made are kept in signed cookies limited to the shop's path.

To start it on your own computer, with made-up shops and no key: [development guide](docs/engineering/DEVELOPMENT.md#start-the-shop). Before your first change: [CONTRIBUTING.md](CONTRIBUTING.md).

## Checks

What each one proves, and what nobody has tested: [testing](docs/engineering/TESTING.md).

```sh
pnpm typecheck && pnpm test            # rules for shops, addresses, prices and cookies
ASSET_ORIGIN=http://north-host.localhost:3100 pnpm build && pnpm test:web  # a whole order through the built app, with a pretend Medusa
pnpm test:reviews                                                          # customers' reviews on the same build, with a pretend dashboard
tests/real/medusa.sh <folder of CETECH_Medusa> && pnpm test:real  # the same on CETECH Medusa's real code; settings in checks.yml
python3 -m unittest discover -s tests   # proves that the two checks below find what they should
python3 scripts/check_public_safe.py    # nothing private in tracked files
python3 scripts/check_docs.py           # links, file names and the index match the repository
scripts/team-status.sh "35 minutes ago" # reads the other launch repositories, never writes
```

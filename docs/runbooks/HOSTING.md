# Putting the shop online, and going back

**State on 24 December 2026, 08:15 UTC: built, rehearsed, and published up to the newest `main` on the branch `deploy-staging`. Nothing is online.** Staging and production wait for the owner's set-up below.

## How a change reaches customers

1. A pull request passes "Checks". One that touches the image, `deploy/`, `edge/` or the shop records also passes "Release rehearsal".
2. After the merge, when "Checks" is green on `main`, **"Release to staging"** builds one image for staging and one for production, rehearses a release with the real one, publishes both to GitHub's registry, and moves the branch `deploy-staging`. Dokploy deploys that branch.
3. It then reads the live shop from outside (`deploy/check-live.mjs`; no basket, no order). If that fails and staging was healthy before, it puts the release before back.
4. **"Release to production"** is started by hand, only with a link to the owner's yes, and only for the commit staging runs. It checks and goes back in the same way.

5. **"Live check"** reads the online shops every hour and can be started by hand. A failed run is the alarm.

Two copies run on each server: the newest release and the one before it. The router sends everybody to the newest that answers its health check, so a release takes over only once it works, and if it stops working the one before it takes over by itself. Changing a setting in Dokploy and pressing Deploy restarts both, which is a gap of a few seconds.

`deploy-staging` and `deploy-production` are written by the workflows. Never edit them by hand.

## Set-up, once, by the owner

The keys are typed by the owner, never written in GitHub issues, chat or this repository.

### Staging

1. **Cloudflare, DNS of `cetechbpa.com`:** an A record `staging-intl`, with the same address and the same orange cloud as `medusastaging`.
2. **Dokploy, staging server:** a new project, then a **Compose** service. Provider GitHub, this repository, branch `deploy-staging`, Compose path `./compose.yml`, Autodeploy on. Leave Isolated Deployments off and add nothing under Domains: the file does both.
3. **Its Environment tab,** then Deploy:

| Name | Value |
|---|---|
| `MEDUSA_URL` | Medusa staging's https address, no slash at the end |
| `CETECH_MEDUSA_KEY` | Medusa staging's publishable key "CETECH Next.js API" |
| `SESSION_SECRET` | A new random value (`openssl rand -hex 32`). Keep it: changing it empties every basket |

### Production

Only after staging works. The same three steps with DNS name `intl`, the production server, branch `deploy-production` and production's own values, plus `CETECH_EDGE_KEY` (another new random value) in the Environment tab. Then in GitHub, Settings, Secrets and variables, Actions:

| Secret | Value |
|---|---|
| `CETECH_EDGE_KEY` | The same value as in Dokploy |
| `CLOUDFLARE_API_TOKEN` | A token from Cloudflare's template "Edit Cloudflare Workers", limited to the zone `cetechbpa.com` |
| `CLOUDFLARE_ACCOUNT_ID` | From the overview page of `cetechbpa.com` in Cloudflare |

## `cetechbpa.com/intl`

The website and the shop share one hostname. A small Cloudflare Worker (`edge/worker.mjs`) sends `/intl` and everything under it to `intl.cetechbpa.com`, and passes everything else on untouched. Cloudflare's own rule for this (a host header override) needs an Enterprise plan.

- **On:** the workflow "Switch the shop's path on or off". It first checks the shop's server, and afterwards checks both the shop and the website. If that fails it switches itself off.
- **Off:** the same workflow. `/intl` goes back to the website, which answers 404 there as it does today. WordPress is never changed.
- **When the shop is away** the Worker says "Back in a moment" with status 503, so search engines don't drop the pages. Forms are never sent twice.
- **Limit:** Cloudflare's free plan allows 100,000 Worker requests a day for the account. Pages and pictures count; scripts and styles don't. Past it, set the route to fail closed, or move to the paid plan before a campaign.
- **Cloudflare's security rules still apply to `/intl`.** On 24 December a challenge answered 403 to addresses with `per_page` or `add-to-cart` in them, on the whole site. The shop uses neither. The addresses it does use (`page`, `sort`, `brand`, `min`, `max`, `stock`, `q`, the payment return) were not challenged.

## When something is wrong

| What you see | Do |
|---|---|
| A bad release | "Release to production", action `back`. Staging: merge the repair, or wait: it went back by itself |
| Stop releases to staging | Repository variable `STAGING_RELEASES` = `off` |
| Payment must stop at once | [Opening the shop](../plan/OPENING-THE-CETECH-SHOP.md) |
| Take the shop off the website | "Switch the shop's path on or off", `off` |
| Which release runs | `https://<hosting name>/healthz` |
| Logs | Dokploy, the service, Logs. Each error is one JSON line with an `event` |

## Rehearse it on your own computer

```
docker build -t shop:production --build-arg ASSET_ORIGIN=https://intl.cetechbpa.com .
corepack enable && pnpm --dir edge install --ignore-workspace --frozen-lockfile
node tests/release/rehearse.mjs shop:production
```

It takes about a minute and uses the same router as Dokploy, Cloudflare's own Worker runtime, a pretend Medusa and a pretend website. It covers a missing setting, a first release, a release while customers read, a release that doesn't start, going back, a copy that dies and the whole shop being down.

**Not covered by it:** Dokploy itself, real certificates, Cloudflare's cache and security rules, and real speed. Those need staging.

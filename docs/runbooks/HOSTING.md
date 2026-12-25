# Putting the shop online, and going back

**State on 24 December 2026, 10:20 UTC: staging is online** at `https://staging-intl.cetechbpa.com/intl`, with products and prices from Medusa staging. Ghana can check out there with Paystack's **test** payments only, on the owner's yes of 24 December, and every page says it is a test shop. Nobody can sign in there yet. Production waits for the owner's set-up below and an explicit yes.

## How a change reaches customers

1. A pull request passes "Checks". One that touches the image, `deploy/`, `edge/` or the shop records also passes "Release rehearsal".
2. After the merge, when "Checks" is green on `main`, **"Release to staging"** builds one image for staging and one for production, rehearses a release with the real one, publishes both to GitHub's registry, and moves the branch `deploy-staging`. Dokploy deploys that branch. A merge that changes only documents starts no checks of the shop and no release: the image holds no documents.
3. It then reads the live shop from outside (`deploy/check-live.mjs`; no basket, no order). If that fails and staging was healthy before, it puts the release before back.
4. **"Release to production"** is started by hand, only with a link to the owner's yes, and only for the commit staging runs. It checks and goes back in the same way.
5. **"Live check"** reads the online shops every hour and can be started by hand. A failed run is the alarm.
6. **"Release dashboard to staging"** does the same for the operator dashboard, on the branch `deploy-dashboard-staging`. See "The operator dashboard" below.
7. **"Practise going back on staging"** is started by hand. It puts staging back to the release before, times it, and puts the newest release on again.

Two copies run on each server: the newest release and the one before it. The router sends everybody to the newest that answers its health check, so a release takes over only once it works, and if it stops working the one before it takes over by itself. Changing a setting in Dokploy and pressing Deploy restarts both, which is a gap of a few seconds.

**Whom the shop's limits count** comes from the router, which `deploy/compose.yml` tells the shop with `ADDRESS_FROM: router`. Nobody types it. Never open a port of the shop beside the router, and leave the router's own set-up for forwarded headers as it is: [why](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts).

The branches that start with `deploy-` are written by the workflows. Never edit them by hand.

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
| `CETECH_CUSTOMER_KEY` | The private half of the shop's customer key, made on this server ([how](../architecture/SIGN-IN.md#switching-it-on-for-a-shop)). Medusa has the public half |
| `SESSION_SECRET` | A new random value (`openssl rand -hex 32`). Keep it: changing it empties every basket and ends every private order link |
| `VISITS_URL` | Umami's https address, no slash at the end ([visitor statistics](../architecture/VISITORS.md)). Not a secret |
| `CATALOGUE_SECONDS` | Optional. How many seconds a product answer from Medusa is kept; 30 when left out |

Don't run `pnpm load` against staging: other teams share the server, and Medusa staging answers for the shop. A gentle test ran there on 24 December ([pass marks](../plan/PASS-MARKS.md)). The full one belongs on production's own server, before it opens.

**One test shop on staging for each other design.** They show the same products as `/intl`, so the owner can judge a design at a real address while `/intl` stays as it will open:

| Address | Design |
|---|---|
| `/atlas` | `atlas` |
| `/furniture` | `studio` |
| `/makeup` | `bloom` |
| `/electronics` | `volt` |
| `/books` | `folio` |
| `/pottery` | `clay` |

They are the other records in `config/cetech-staging.json`, under the same host and in the same container. At `/atlas` the logo is drawn after the one in the owner's picture and waits for the original file, and the pages about services, delivery, help and the company wait for the owner's yes: copy none of them to the real shop before that. Four rules keep them from getting in the way, and `tests/unit/release.test.ts` checks them:

- `/intl` stays first in the file: the release workflow reads the address of the first record.
- They name no value the server doesn't have already. A missing one would stop the whole release, `/intl` too.
- They have no sign-in and no way to pay: AccessLobby and Paystack send people back to `/intl` only. With `tryCheckout` the basket and the checkout can still be tried, up to a last step that says nobody can pay. No order is made.
- Search engines are asked to stay out, as on all of staging, and their visits aren't counted.

The check after a release reads `/intl` in full, and the home and one product of every test shop. A fault in one of them puts the release before back. To try the check on your own machine, start the built shop with this file. To take a test shop away, delete its record, and its design from the test's list.

### Production

Only after staging works. The server is not chosen yet; the owner chooses it. The order lets the owner do their part in one sitting:

1. **"Release to production"**, with the commit staging runs and the link to the owner's yes. The very first run only makes the branch `deploy-production`. It says so, and checks nothing: no server follows the branch yet.
2. **The owner's sitting:** the same three steps as for staging, with DNS name `intl`, the production server, branch `deploy-production` and production's own values: `MEDUSA_URL`, `CETECH_MEDUSA_KEY`, `SESSION_SECRET`, and `CETECH_EDGE_KEY` (another new random value). Then the four GitHub secrets below, and Deploy in Dokploy. This shows nobody anything: `/intl` is still off, the server sends visitors to the website, and the shop's record keeps payment closed.
3. **"Live check"**, started by hand, reads the shop on its own server. A red run names what is wrong.
4. A second release, and then the action `back`, so that going back was tried before customers come. Then the load test (workflow "Checks before opening"): 10, 25 and then 50 people reading for a minute each. The owner and Medusa's team agree to the exact time first, not during their updates or practice orders and never once the shop is open. It stops by itself when requests fail or get slow; ask before a second try.
5. [Opening the shop](../plan/OPENING-THE-CETECH-SHOP.md): `/intl`, payment and sign-in, each with its own yes.

Then in GitHub, Settings, Secrets and variables, Actions:

| Secret | Value |
|---|---|
| `CETECH_EDGE_KEY` | The same value as in Dokploy |
| `CLOUDFLARE_API_TOKEN` | A token from Cloudflare's template "Edit Cloudflare Workers", limited to the zone `cetechbpa.com` |
| `SHOP_TESTER_KEY` | A new random value of 20 characters or more. The owner keeps it: it is in the address testers open |
| `CLOUDFLARE_ACCOUNT_ID` | From the overview page of `cetechbpa.com` in Cloudflare |

### A new setting, such as the customer sign-in key

A shop record that names a new variable makes the next release ask for it, and refuse to start without it. So type the value into Dokploy's Environment tab first, and merge the change to the record after. For the customer sign-in key, Medusa must also have its public half before that: the command and the order are in [Sign-in and accounts](../architecture/SIGN-IN.md#switching-it-on-for-a-shop).

## `cetechbpa.com/intl`

The website and the shop share one hostname. A small Cloudflare Worker (`edge/worker.mjs`) sends `/intl` and everything under it to `intl.cetechbpa.com`, adds the shop's lines to `/robots.txt`, and passes everything else on untouched. Cloudflare's own rule for this (a host header override) needs an Enterprise plan.

- **Testers only:** the workflow below, state `testers`. The shop is then at its real address only for a browser that opened `https://cetechbpa.com/intl?tester=<SHOP_TESTER_KEY>` once; it lasts two days. Everybody else gets the website's own 404, as before. This is how a practice order is paid before the opening: Paystack sends the tester back to `https://cetechbpa.com/intl/payment/return`, the address that stays. It still puts the Worker on the live website, so it needs the owner's yes.
- **On:** the workflow "Switch the shop's path on or off". It first checks the shop's server, and afterwards checks both the shop and the website. If that fails it switches itself off.
- **`cetechbpa.com/robots.txt`:** crawlers read only this file, so with `on` the Worker adds the lines of `/intl/robots.txt`, the shop's sitemap among them, at its end. The website's file stays as it is, and what its plugins write keeps working. If the shop doesn't answer, the website's own file goes out unchanged. With `testers` and `off` nothing is added. Nobody changes anything in WordPress.
- **Off:** the same workflow. `/intl` goes back to the website, which answers 404 there as it does today. WordPress is never changed.
- **When the shop is away** the Worker says "Back in a moment" with status 503, so search engines don't drop the pages. Forms are never sent twice.
- **Limit:** Cloudflare's free plan allows 100,000 Worker requests a day for the account. Pages and pictures count; scripts and styles don't. Past it, set the route to fail closed, or move to the paid plan before a campaign.
- **Cloudflare's security rules still apply to `/intl`.** On 24 December a challenge answered 403 to addresses with `per_page` or `add-to-cart` in them, on the whole site. The shop uses neither. The addresses it does use (`page`, `sort`, `brand`, `min`, `max`, `stock`, `q`, the payment return) were not challenged.

## Close payment

It needs nobody's yes. Use the first way you have access to:

1. **In Dokploy:** type `PAYMENTS_CLOSED` = `yes` in the shop's Environment tab and press Deploy. This waits for nobody.
2. **From a computer with the repository and the right to push:** `node deploy/release.mjs close production`, run from the commit that production runs (`node deploy/release.mjs now production` names it).
3. **The workflow "Close or open payment"**, action `close`. It waits for a free GitHub machine: in the night of 24 December that took 15 minutes and more. Cancel other waiting runs first.

- **What it does:** nobody can start a payment, in any shop on that server. Shops, baskets and accounts go on, and the basket says to come back later. Whoever has paid already still gets the order. A payment page that is already open at Paystack can still be paid, and becomes an order too.
- **How fast:** the pass mark is two minutes from the decision. The workflow prints the time since it was started, the wait for a machine included. Both copies start again, so the shop may be away for some seconds. Tried on staging on 25 December with the workflow: 15 seconds of work to close and 16 to open, with the shop away for about 2 seconds each time. The wait for a machine came on top, 52 seconds and 111, so closing took 70 seconds in all and opening 130. The way through Dokploy has not been timed.
- **It lasts:** a new release and going back leave payment closed. `/healthz` says `"payments":"closed"`.
- **Open again:** the same workflow, action `open`, with the link to the owner's yes for production. If somebody typed the variable in Dokploy, delete its line and deploy: any value closes, `no` too. Opening gives back only what the shop's record allows.

It works from the first release that holds it. Changing the shop's record instead takes a merge, its checks and a release: about an hour.

## The operator dashboard

It has no public address, and gets one only after a real staff sign-in has been tested. The CETECH shop opens without it, so its set-up can wait. It runs next to its own Postgres 16 database, which holds everything it knows, pictures included.

**Set-up on the staging server, by the owner:** a Dokploy Compose service like the shop's, with branch `deploy-dashboard-staging`, Compose path `./compose.yml`, Autodeploy on, Isolated Deployments off and nothing under Domains. Two values are needed in its Environment tab, both new random ones (`openssl rand -hex 32`): `DATABASE_PASSWORD`, which can't be changed there later, and `DASHBOARD_SECRET`. The names for sign-in and for the shops are in `deploy/dashboard.yml` and stay empty until then.

**Releases:** one copy runs, so a release takes the dashboard away for up to half a minute. The shops don't notice. Nothing outside the server can check it: look in Dokploy, where the service `dashboard` must be healthy.

**Copies of the database:** one just before every release and one every 24 hours, in the volume `backups`. Old ones go after 14 days, only when a new copy worked, and the newest 7 always stay. They are on the same server, so before staff put real work in it, point a Dokploy volume backup at that volume.

**Going back:** `node deploy/release.mjs back dashboard-staging`, by somebody who may push to the repository. If the newer release changed the tables, put the copy from before it back too, in a terminal on the server, in the folder of the service (`docker compose` needs the project name Dokploy shows, with `-p`):

```
docker compose stop dashboard
docker compose exec backup ls /backups
docker compose exec backup pg_restore --clean --if-exists --single-transaction -d dashboard /backups/<file>
docker compose up -d dashboard
```

This loses what staff changed after that copy.

## The newsletter's list software

A Compose service of its own, deployed by hand. **Not yet:** its server is not chosen. Its set-up is in [NEWSLETTER.md](../architecture/NEWSLETTER.md).

## When something is wrong

| What you see | Do |
|---|---|
| A bad release | "Release to production", action `back`. Staging: merge the repair, or wait: it went back by itself |
| Stop releases to staging | Repository variable `STAGING_RELEASES` = `off`; for the dashboard `DASHBOARD_RELEASES`. Or disable the workflows "Release to staging" and "Release dashboard to staging" under Actions. A release that has started still finishes |
| The server's Docker crashed or restarted | Our containers start again by themselves. If they don't, start the existing ones in Dokploy, databases first. Don't clean up before they run: a clean-up removes stopped containers and their images |
| A service must stay off | Stop it in Dokploy, and stop it again whenever Docker has restarted: `restart: always` brings a stopped container back then |
| Release to staging again after that | Undo it. The next green merge is released by itself. To catch up at once, start both workflows by hand with the newest commit of `main` whose "Checks" are green |
| Stop releases of the dashboard | Repository variable `DASHBOARD_RELEASES` = `off` |
| Payment must stop at once | [Close payment](#close-payment) |
| Take the shop off the website | "Switch the shop's path on or off", `off` |
| Which release runs | `https://<hosting name>/healthz` |
| A 403 with a `ray` in a check | Look it up in Cloudflare, Security, Events: it may be Cloudflare's rule, not the shop. Seen once on staging on 24 December, after several quick runs of the check; cause not found |
| Logs | Dokploy, the service, Logs. Each error is one JSON line with an `event` |

## Rehearse it on your own computer

```
docker build -t shop:production --build-arg ASSET_ORIGIN=https://intl.cetechbpa.com .
corepack enable && pnpm --dir edge install --ignore-workspace --frozen-lockfile
node tests/release/rehearse.mjs shop:production
```

It takes about a minute and uses the same router as Dokploy, Cloudflare's own Worker runtime, a pretend Medusa and a pretend website. It covers a missing setting, a first release, a release while customers read, a release that doesn't start, going back, a copy that dies and the whole shop being down.

**Not covered by it:** Dokploy itself, real certificates, Cloudflare's cache and security rules, and real speed. Those need staging.

The dashboard has its own, with its real database: a missing setting, two releases, the copy before a release, going back and restoring.

```
docker build -f dashboard/Dockerfile -t dashboard:rehearsal .
node tests/release/rehearse-dashboard.mjs dashboard:rehearsal
```

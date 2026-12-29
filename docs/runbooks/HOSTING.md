# Putting the shop online, and going back

**State on 24 December 2026, 10:20 UTC: staging is online** at `https://staging-intl.cetechbpa.com/intl`, with products and prices from Medusa staging. Ghana can check out there with Paystack's **test** payments only, on the owner's yes of 24 December, and every page says it is a test shop. Nobody can sign in there yet. Production waits for the owner's set-up below and an explicit yes.

## How a change reaches customers

1. A pull request passes "Checks". One that touches the image, `deploy/`, `edge/` or the shop records also passes "Release rehearsal".
2. After the merge, when "Checks" is green on `main`, **"Release to staging"** builds one image for staging and one for production, rehearses a release with the real one, publishes both to GitHub's registry, and moves the branch `deploy-staging`. Dokploy deploys that branch. A merge that changes only documents starts no checks of the shop and no release: the image holds no documents.
3. It then reads the live shop from outside (`deploy/check-live.mjs`; no basket, no order). If that fails and staging was healthy before, it puts the release before back. If it passes, the image gets a second name in the registry, `healthy-<commit>-staging`. An image without that name was not seen healthy, is older than this change (29 December 2026), or its mark failed: look at the run. So a red run can also mean only a failed mark.
4. **"Release to production"** is started by hand, only with a link to the owner's yes, and only for the commit staging runs. It checks and goes back in the same way.
5. **"Live check"** reads the online shops every few hours (planned hourly, GitHub runs it less often) and can be started by hand. Switched off since 27 December 2026, 20:03 UTC. A failed run is the alarm.
6. **"Release dashboard to staging"** does the same for the operator dashboard, on the branch `deploy-dashboard-staging`. See "The operator dashboard" below.
7. **"Practise going back on staging"** is started by hand. It puts staging back to the release before, times it, and puts the newest release on again. That release still runs as the other copy, so nothing is downloaded. With the full commit of an older release that staging had, it goes back to that one instead, and then puts both later ones on again. Done after a nightly clean-up, that proves the server can fetch an old image from GitHub's registry.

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

Each also has example articles, two topics and a landing page (`/pages/weekend-jobs`), so that everything a shop can write can be seen. They say that they are examples. `/intl` and the real shop have none.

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

The alarm needs two more: [below](#the-alarm).

### A new setting, such as the customer sign-in key

A shop record that names a new variable makes the next release ask for it, and refuse to start without it. So type the value into Dokploy's Environment tab first, and merge the change to the record after. For the customer sign-in key, Medusa must also have its public half before that: the command and the order are in [Sign-in and accounts](../architecture/SIGN-IN.md#switching-it-on-for-a-shop).

## `cetechbpa.com/intl`

The website and the shop share one hostname. A small Cloudflare Worker (`edge/worker.mjs`) sends `/intl` and everything under it to `intl.cetechbpa.com`, adds the shop's lines to `/robots.txt`, and passes everything else on untouched. Cloudflare's own rule for this (a host header override) needs an Enterprise plan.

- **Testers only:** the workflow below, state `testers`. The shop is then at its real address only for a browser that opened `https://cetechbpa.com/intl?tester=<SHOP_TESTER_KEY>` once; it lasts two days. Everybody else gets the website's own 404, as before. This is how a practice order is paid before the opening: Paystack sends the tester back to `https://cetechbpa.com/intl/payment/return`, the address that stays. It still puts the Worker on the live website, so it needs the owner's yes.
- **On:** the workflow "Switch the shop's path on or off". It first checks the shop's server, and afterwards checks both the shop and the website. If that fails, or the website gives no answer, it switches itself off.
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

## The alarm

A second small Cloudflare Worker (`edge/watch.mjs`) reads the shop every minute from outside its server, as a customer would, and sends a message to a phone through [ntfy](https://ntfy.sh). It only reads. **Not switched on yet: it waits for the owner's set-up below.**

| It reads | It rings when |
|---|---|
| `/healthz` on the hosting name | the shop's server doesn't answer |
| The front page at the public address | customers can't open the shop, whatever the reason |
| The product list, and the first product on it | a page is broken, or the shop shows no products |
| Medusa's own health address, if one is given | Medusa doesn't answer |
| `/health/alerts` on the hosting name | the shop answers, but in the last ten minutes five pages or forms failed, three orders couldn't be made, or signing in failed ten times |

- **When:** after three looks in a row fail, so about a minute after the fault, or two. A restart between two looks doesn't ring. One message at once, again after 15 minutes and then every hour, one more if something else stops, and one when the shop answers again. A message about a fault opens [the steps for whoever is woken](TROUBLE.md), with a button for the shop.
- **Every day after 07:00 UTC** a quiet "all is well" comes. If it doesn't, the alarm itself is broken.
- **What it can't see:** that payment fails at Paystack, a wrong price, or that Cloudflare as a whole is away, because it runs there. "Live check" on GitHub still reads the shops, but only every few hours: 5 times in the 24 hours to 27 December 2026, and not at all since it was switched off that evening.

**Set-up, by the owner, about 15 minutes (an estimate):**

1. Decide who is called, and who when that person can't. Each installs the app ntfy on their phone.
2. Make a free account on ntfy.sh and an access token in it. Without an account, ntfy counts messages by internet address, and Cloudflare's machines share theirs with strangers.
3. Think of a topic name of 20 random letters and numbers or more. It is like a password: whoever knows it can read the messages. Each phone subscribes to it in the app.
4. On Android, switch on instant delivery for the topic, and allow the highest priority to ring in "Do not disturb". On an iPhone, look what your Focus settings let through.
5. In GitHub, Settings, Secrets and variables, Actions: `ALARM_TOPIC` and `ALARM_TOKEN`, and if they aren't there yet `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. If Medusa's team names an address that answers 200 when it is well: `MEDUSA_HEALTH_STAGING` and `MEDUSA_HEALTH_PRODUCTION`.

Then start the workflow **"Alarm"**, first for staging. Within about two minutes each phone gets "the alarm is on", at every start of the workflow with `on`, so that is also the way to test it. Production follows once `/intl` is open to everybody; before that the workflow refuses, because the alarm would ring at once. `off` in the same workflow removes it, for example before planned work.

**When it rings:** [the shop is down](../operations/OPERATIONS.md#the-shop-is-down).

## Too many requests

**One visitor who asks too much** is stopped by the shop itself ([`src/lib/visitor-limits.ts`](../../src/lib/visitor-limits.ts); with more than two copies set [`LIMITS_URL`](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts)). **Very many visitors at once,** such as robots that open pages from thousands of addresses, stay under that limit, each by itself. For them the shop decides whom to serve first ([`src/lib/pressure.ts`](../../src/lib/pressure.ts)). Nothing of it is felt while there is time for everybody:

| Who | When there isn't time for everybody |
|---|---|
| Basket, checkout, order, account, payment, forms, files, `robots.txt`, sitemaps | Never turned away |
| Somebody with a cookie of this shop | Turned away last |
| Somebody without one | Sees "One moment, please" for about 4 seconds, once, and then counts as the line above |
| Links that robots collect: filters, sorting, old WooCommerce instructions | Turned away first |

The answer is 503 with `x-shop-closed: busy`, which tells search engines to come back and the Worker in front not to repeat the question. The log says `shop_busy`, once a minute at most.

**VERIFIED** on 26 December 2026 on one computer, with 3,800 made-up products, a pretend Medusa and 12 customers who bought at the same time ([`tests/scale/flood.test.ts`](../../tests/scale/flood.test.ts)). A server is slower or faster than that computer, so read the table as a comparison:

| Robot pages a second | Before | Now |
|---|---|---|
| 20 | Customers feel nothing | The same |
| 40, mostly category pages | Pages took up to 8 seconds, the checkout 2 | The checkout takes a third of a second. Some new visitors wait once |
| 100 | Not measured. At 60 customers waited up to 23 seconds, and at 150 the program ran out of memory and stopped | The checkout takes a third of a second. Most new visitors wait once |
| 400 | Not measured | The shop stays up. The checkout takes 0.6 seconds |

Robots that keep the shop's cookie count as people. With 60 to 150 of their pages a second the shop stayed up and the checkout worked, but a new page could take half a minute. That is what Cloudflare is for.

**When `shop_busy` goes on for more than a few minutes:** look in Cloudflare's security events whether people or robots come. Robots: switch on the rule for lists, below. People: a second copy of the shop (`SHOP_COPIES`), if the server has 640 MB to spare.

### At Cloudflare

**Nothing is entered yet.** The domain also carries the live website, so there is one set of steps for both, being agreed in [issue 304](https://github.com/WB-DevWorld/Complicated-Storefront/issues/304): the rules, what must never be behind a robot check, and how they are tried on staging. They are entered only with the owner's yes, and no existing rule is replaced.

- For `/intl` it is one rule, normally switched off: during a flood, a robot check for category and product lists, not for checked search engines or for anybody with a cookie of the shop. The alarm sends such a cookie. The workflows that read the whole shop don't, so don't start them while the rule is on.
- The rate limiting rule that stood here is dropped. The free plan has one for the whole domain, it counts each address by itself, and the shop does that already.
- Never use Bot Fight Mode on this domain. It can't leave out single addresses, so it could stop Medusa's messages to `/intl/order-placed`.

## The operator dashboard

**State, 25 December 2026: prepared for staging, not running yet.** It runs next to its own Postgres 16 database, which holds everything it knows, pictures included. The shops ask it over the server's own network, at `storefront-dashboard`. Its public addresses, and everything about sign-in that is no secret, stand in `dashboards` in `deploy/render.mjs`:

| | Staging |
|---|---|
| The dashboard | `https://staging-shops.cetechbpa.com` |
| Drafts, each behind a signed link | `https://staging-shops-preview.cetechbpa.com`, served by the shops |
| AccessLobby's name for it | `storefront-dashboard-staging` |

**Neither address answers until a real staff sign-in was tested.** That needs no server: `node tests/live/sign-in.mjs` in `dashboard/` runs the dashboard and a browser on one computer against the real AccessLobby. When it passes and the DNS records exist, change `open` to `true` in `deploy/render.mjs`, and release the dashboard and the shop. To close both addresses, change it back. Staging's passed all 13 steps on 26 December 2026, with two test accounts and AccessLobby's staging, and are open since the release after that. Production has its own registration and needs its own test.

**Set-up on the staging server, by the owner, in one sitting:**

1. **Cloudflare, DNS of `cetechbpa.com`:** two A records, `staging-shops` and `staging-shops-preview`, with the same address and the same orange cloud as `staging-intl`, and the TXT record that AccessLobby names.
2. **Dokploy:** a Compose service like the shop's, with branch `deploy-dashboard-staging`, Compose path `./compose.yml`, Autodeploy on, Isolated Deployments off and nothing under Domains. Its network has a fixed range (`subnet` in `deploy/render.mjs`), because the shared server had no automatic ones left on 26 December 2026. Any other new Compose service there needs one too. If Docker says the range overlaps, ask on AccessLobby issue 367 for a free one and type it as `DASHBOARD_SUBNET`. Never remove a network there.
3. **Its Environment tab,** then Deploy:

| Name | Value |
|---|---|
| `DATABASE_PASSWORD` | New and random (`openssl rand -hex 32`). It can't be changed there later |
| `DASHBOARD_SECRET` | New and random |
| `SETTINGS_KEY` | New and random, the same on the shop's service |
| `VAULT_KEY` | New and random, the same on the shop's service. Keep it: when it changes, every key of a shop must be put in again |
| `OWNER_PERSON_ID` | The owner's number from their AccessLobby **staging** account page |
| `MEDUSA_URL` | The same as on the shop's service |
| `MEDUSA_ADMIN_KEY` | Can come later: [orders and customers](../architecture/BRAND-ORDERS.md#switching-it-on) |
| `ERPNEXT_URL`, `ERPNEXT_LOGINS` | Can come later: [what customers ask for, sent to ERPNext](../architecture/ASKED-FOR.md#sent-to-erpnext-by-itself) |

4. **The shop's service:** the same `SETTINGS_KEY` and `VAULT_KEY`, then Deploy. From then on the shops follow what is published in the dashboard. A shop that nobody published there stays as its file says. `SETTINGS_MAY_SELL` stays empty, so nothing there can open payment or sign-in in a shop from the file.

**Releases:** one copy runs, so a release takes the dashboard away for up to half a minute. The shops don't notice. Start "Release dashboard to staging" by hand with the commit. While its address is closed, look in Dokploy: `storefront-dashboard` must be healthy. Once it is open, the workflow reads it from outside (`deploy/check-dashboard.mjs`). It never goes back by itself, because the newer release may have changed the tables.

**A release is two steps,** because Compose stops the old dashboard before a copy in the same step is made. First only the containers that make the copies are renewed, by a commit on the deploy branch that changes nothing else. Each writes a mark into the small volume `copied`, `/healthz` of the dashboard shows it, and `deploy/check-copy.mjs` waits for it up to ten minutes. Only then the new image is released, and the copies are not made again. What staff change in the minute or two between is not in the copy. Not covered: going back (it is one step, as before), a line of the Environment tab changed without Deploy, and a release that changes the containers for the copies or the database themselves. In those the old order holds: the dashboard stops, then the copy is made.

**Copies of the database:** one just before every release and one every 24 hours, in the volume `backups`. Old ones go after 14 days, only when a new copy worked, and the newest 7 always stay. They are on the same server, so before staff put real work in it, [copies must go elsewhere too](../operations/RECOVERY.md). They don't hold Postgres's roles. The back end makes its own when it starts, so on a new server deploy once with the profile `backend` before you put its copy back into an empty database.

**Going back:** `node deploy/release.mjs back dashboard-staging`, by somebody who may push to the repository. If the newer release changed the tables, put the copy from before it back too, in a terminal on the server, in the folder of the service (`docker compose` needs the project name Dokploy shows, with `-p`):

```
docker compose stop storefront-dashboard
docker compose exec backup ls /backups
docker compose exec backup createdb restored
docker compose exec -e PGOPTIONS="-c log_min_messages=fatal" backup pg_restore --exit-on-error -d restored /backups/<file> 2>/dev/null \
  && docker compose exec backup psql -d postgres -v ON_ERROR_STOP=1 -c "alter database dashboard rename to before_restore" -c "alter database restored rename to dashboard" \
  && docker compose up -d storefront-dashboard \
  || echo "STOP: not restored. Read below before you do anything else"
```

The copy goes into an empty database, which then takes the place of the old one. The last four lines are one command, so a damaged file can't take the place of the old database, also when the whole block is pasted: it says STOP, and the old database is still there under its own name. Then `dropdb restored`, and take an older file. The command hides its own error on purpose, because `pg_restore` can print a customer's row in it, and so can the database's log. Never paste either into a chat, an issue or a page. A full disk says STOP too, so look at `df -h` first. Until 25 December 2026 this page restored over the running database. That leaves the newer release's tables behind, and the same release can't start again later ([the lesson](../../LESSONS_LEARNED.md#a-restore-that-worked-and-would-have-stopped-the-next-release)). The rehearsal below practises these commands, with a damaged copy too.

**Before staff come back:** this loses what they changed after that copy, and brings back what they had ended. Look in `before_restore` for staff switched off, permissions taken away, pages and pictures taken down and shops closed since then, and do it again. When all is well: `docker compose exec backup dropdb before_restore`.

**If the copy before a release fails,** the workflow stops at "Copy the databases while the old dashboard runs" and says which copy failed. The old dashboard goes on and nothing of the new release has started. Read `docker compose logs backup` (or `backend-backup`), repair the cause (often a full disk), and start the workflow again. When the dashboard is down already it can't tell that the copies are made: tick "down" when starting the workflow. Then the new one still waits for the dashboard's own copy, but not for the back end's.

### Many brands on one server

Built into `deploy/compose.yml` and `deploy/render.mjs`, and **off** without `SETTINGS_KEY`, `VAULT_KEY`, `PLATFORM_EDGE_KEY` or `SHOP_COPIES` in the Environment tab. Rehearsed with the real image and router on 25 December 2026, not tried on a server.

**Only staging's file has these parts.** Production's stays word for word as it was, and `tests/unit/release.test.ts` holds it to that. After the opening, and once staging has run with them and gone back, production joins with one word in the list `manyBrands` in `deploy/render.mjs`. The router's labels are then written as a list, some of them empty, and a volume `settings` is made. Dokploy rewrites the file with a Docker Compose of its own, so watch the first release: health, every route, and going back.

Only the owner types `VAULT_KEY`, `PLATFORM_EDGE_KEY` and the dashboard's `CLOUDFLARE_API_TOKEN`, `MEDUSA_ADMIN_KEY` and `ERPNEXT_LOGINS`.

| Line in the Environment tab | What it does |
|---|---|
| `SETTINGS_KEY` | The key that the shops and the dashboard both know. It switches the link between them on |
| `SETTINGS_URL`, `PREVIEW_ORIGIN` | The dashboard's address and the address for drafts. Filled in from `deploy/render.mjs`; type them only to use others |
| `SETTINGS_MAY_SELL` | The shops whose payment and sign-in follow the dashboard. `*` for all |
| `SETTINGS_COPY` | Filled in, `/home/node/settings.json`: the last settings, kept in the volume `settings` for a restart while the dashboard is away |
| `VAULT_KEY` | Opens brands' keys that come locked from the dashboard. The same there, 32 characters or more |
| `PLATFORM_EDGE_KEY` | Opens a road for brands' own domains, see below |
| `SHOP_COPIES` | How many containers of the newest release share the visitors. Empty is one. Each may use 640 MB |

**Brands' own domains.** Cloudflare adds the header `x-platform-key` with the value of `PLATFORM_EDGE_KEY` to requests for brands' domains ([switching it on](../architecture/DOMAINS.md#switching-it-on)). The router then has one more rule for the shop: that header with that value, whatever the host name. So a new brand needs no release. It is no catch-all: without the key nothing matches, and its priority is below zero, so the exact name of any other team on the router always wins. The shop itself answers "not found" for a domain that no brand has. Use a new random value (`openssl rand -hex 32`), and only letters and digits.

**More containers.** While a release takes over, a request that reached no container is sent once more. Readers noticed nothing in most rehearsals; in one, 1 of 1,875 pages failed ([known issues](../plan/KNOWN-ISSUES.md)). When a container dies, some requests fail for the few seconds until the router knows. If all of the newest are gone, the release before takes over, as today. Look at the server's free memory first. **Staging's server is shared: ask the other teams before setting `SHOP_COPIES` there**, since each container may take 640 MB.

**One shop back from a copy.** [`deploy/restore-shop.sql`](../../deploy/restore-shop.sql) puts back one shop of the dashboard, with its pages, articles, topics, menus, pictures and their versions, its rules for customers of other shops, its ready-made answers and its referral partners. Partners kept by the back end don't come back with it, and a copy from before that switch brings the dashboard's old ones back: at its next start it then stops asking the back end for them. What customers wrote stays as it is today. It leaves every other shop as it is now. Staff keep their rights, and texts written since the copy stay. In a terminal on the server, in the folder of the dashboard's service, with the file beside you:

```
docker compose exec backup createdb earlier
docker compose exec -e PGOPTIONS="-c log_min_messages=fatal" backup pg_restore --exit-on-error -d earlier /backups/<file> 2>/dev/null \
  && docker compose exec -T -u postgres database psql -U dashboard -d dashboard -v ON_ERROR_STOP=1 -v shop=<its short name> < restore-shop.sql \
  || echo "STOP: the shop was not restored"
docker compose exec backup dropdb earlier
```

An error anywhere changes nothing. A shop's domains, keys, brand and staff are not part of it: they stay as they are now.

## The back end beside the dashboard

[The back end](../architecture/BACK-END.md) is in the dashboard's image and in its Compose service, and does not run until it is switched on. **On no server yet.** Staging comes next, for the day totals only. **[Switching everything on](SWITCHING-ON.md) is the order for all the rest,** with what each step needs, what to look at after it, and the way back.

**Before the first time:** ask on AccessLobby issue 367 whether the shared server has room for 256 MB of memory more. The image grows by 33 MB. It needs no network of its own.

**Switch it on,** in the Environment tab of the dashboard's service, then Deploy:

| Name | Value |
|---|---|
| `COMPOSE_PROFILES` | `backend` |
| `BACKEND_DATABASE_PASSWORD` | New and random (`openssl rand -hex 32`). It can be changed later |
| `BACKEND_KEY` | New and random, 32 characters or more |
| `BACKEND_URL` | `http://storefront-backend:3300`. Leave it out at first to run the back end without anybody using it |
| `BACKEND_PARTS` | Leave it out: then it keeps the day totals only. `service` gives it what customers ask too, with their names and contacts. **Not yet:** only after the day totals have worked there. `move` beside it copies what the dashboard already holds, once ([what happens](../architecture/BACK-END.md#how-what-customers-ask-is-switched)). `partners`: referral partners, in the same way and once orders are read. `profit`: the page Sales and profit, once orders are read. `goods`: the page What sells ([what it needs](../architecture/STORE-REVIEWS.md#switch-it-on-and-off)). `opening`: companies [open their own shops](../architecture/OPENING-A-STORE.md#switching-it-on); **not yet**, it needs the owner's yes, plans and a tried Paystack. `delivery`, beside `opening`: the owners of those shops [set their ways of delivery](../architecture/DELIVERIES.md#the-ways-of-delivery-that-a-seller-offers). `catalogue`: the page [Sellers' offers](../architecture/OFFERS.md), once a shop is a marketplace. `parts`, only beside `registry`: the pages about [each seller's part of an order](../architecture/ORDER-PARTS.md#the-pages), once `PARTS_SECONDS` is set there, and what [a customer who bought from several sellers](../architecture/BUYING-FROM-SEVERAL-SELLERS.md#the-orders-page) sees. Beside those two, `delivery` also shows [the Delivery Engine's trips](../architecture/ORDER-PARTS.md#goods-that-the-delivery-engine-carries) on the same pages, before the first seller's goods are carried. `ledger`, only beside `registry`: the pages about [sellers' money](../architecture/SELLER-LEDGER.md#the-pages). `registry`: the back end learns which brands and shops there are, and gives each its lasting id. The pages at `/business`, about [who may do what](../architecture/BACK-END.md#who-may-do-what), are there from then on. Give the back end the same `OWNER_PERSON_ID` as the dashboard first: without it nobody can invite the first owner. `search`: [the search over all stores](../architecture/SEARCH-ALL-STORES.md), which holds nothing about people. `orders`: staff's orders are asked through the back end; compare one order on staging both ways first, and take the word out to go back. `mail` and `trade`: [order emails](../architecture/ORDER-EMAILS.md#sent-by-the-back-end) and [requests for a trade account](../architecture/SIGN-IN.md), not before the owner's yes. `sellers`: [other businesses in a store](../architecture/SELLERS.md), together with `registry`, whose page says who works for them. Several with a space between |
| `JOBS_AT_ONCE` | Leave it out: 16 jobs side by side. More only when `/healthz` shows late jobs for many businesses. Each takes a database connection |
| `MEDUSA_SECONDS` | `300`: the back end reads new and changed orders from Medusa every five minutes, with the dashboard's `MEDUSA_URL` and `MEDUSA_ADMIN_KEY`. Leave it out at first. The first look reads every order, 100 at a time |
| `STOCK_SECONDS` | `3600`: the back end reads every hour what a shop has in stock, for the page What sells. Leave it out at first |
| `MAIL_SENDERS`, `MAIL_PASSWORDS`, `HELP_LINK_KEY` | Leave them out: the shop's server emails staff's answers. [When and how](../architecture/CUSTOMER-SUPPORT.md) |

Then look at the logs: `backend-database` says that the database is there, `storefront-backend` says which tables it made, and with `BACKEND_URL` the dashboard says `totals_handed_over` within a minute or two. That Dokploy passes `COMPOSE_PROFILES` on is **not tested**: if no `storefront-backend` appears, that is why.

**Switch it off:** empty `BACKEND_URL`, `BACKEND_KEY` and `BACKEND_PARTS`, and Deploy. The dashboard counts by itself again, from what it had before. What the back end counted in between is missing there. It is not lost: it stays in the back end's database, and both parts show once the back end is switched on again. Nothing copies it back to the dashboard. Docker leaves the back end running when only `COMPOSE_PROFILES` is emptied, so stop `storefront-backend` and `backend-backup` in Dokploy too. Its database stays.

**When it breaks,** the dashboard and the shops go on, and the shops keep their day totals until it is back. Its copies are in the volume `backups` as `backend-….dump`, before each release and every 24 hours. A release waits for that copy too, so its tables never change without one; before its database is first made there is nothing to copy. When a copy fails, `backend-backup` says FAILED in its log and becomes unhealthy, and the older ones stay.

**Going back** to an earlier release of the dashboard takes the back end back too, because they are one image. To put its database back, do as for the dashboard with the names `backend` and `storefront-backend`, and make the new one with `createdb -O backend restored`. **After any restore, of either database, deploy once more:** a restored database is a new one that every login may open, and `backend-database` shuts it again at each deploy.

## The newsletter's list software

A Compose service of its own, deployed by hand. **Not yet:** its server is not chosen. Its set-up is in [NEWSLETTER.md](../architecture/NEWSLETTER.md).

## When a picture must go

For a picture that may no longer be shown, such as after a complaint about rights. [What happens by itself](../architecture/PHONES-SPEED-PICTURES.md#when-a-picture-is-taken-down) takes up to two days.

1. **The PIM and Bridge team's manager** takes the picture down, which deletes the original and all its sizes in the picture store, and clears the network in front of that store. A picture that never came from the store has to be deleted at the site where it lies. Its address must then answer 404.
2. **Wait for their line** on [DonLoft issue 122](https://github.com/WB-DevWorld/DonLoft/issues/122): "a picture was taken down", with the date and no address. Empty nothing before it, or the shop fetches the picture and makes its copies again.
3. **Whoever runs the servers** restarts the shop, which empties its memory. A release does that too.
4. **Whoever has Cloudflare access** opens Caching, Configuration, Custom purge, Prefix, and gives the host name the Worker fetches from with each shop's picture path, such as `intl.cetechbpa.com/intl/media/`. That empties all resized pictures there; they are made again when somebody looks at them. **Never "Purge everything":** the website shares that zone.
5. If you know a page that showed it, open the page in a private window: the picture is gone.

Phones and browsers that have the picture already can't be emptied from here. They drop it when they next ask, a day or two after they got it. Search engines keep their own copies: ask for removal in Search Console.

This was agreed with that team on 25 December 2026. Nobody has tried it yet. Later their Bridge sends the shop a signed message, and the shop also reads their list once a day; neither is built here.

## When something is wrong

| What you see | Do |
|---|---|
| A bad release | "Release to production", action `back`. Staging: merge the repair, or wait: it went back by itself |
| Stop releases to staging | Repository variable `STAGING_RELEASES` = `off`; for the dashboard `DASHBOARD_RELEASES`. Or disable the workflows "Release to staging" and "Release dashboard to staging" under Actions. A release that has started still finishes |
| The server's Docker crashed or restarted | Our containers start again by themselves. If they don't, start the existing ones in Dokploy, databases first. Don't clean up before they run: a clean-up removes stopped containers and their images |
| A service must stay off | Stop it in Dokploy, and stop it again whenever Docker has restarted: `restart: always` brings a stopped container back then |
| Release to staging again after that | Undo it. The next green merge is released by itself. To catch up at once, start both workflows by hand with the newest commit of `main` whose "Checks" are green. The shop's also takes an earlier green one, if it is newer than what staging runs, so that later work can wait |
| Stop releases of the dashboard | Repository variable `DASHBOARD_RELEASES` = `off` |
| Payment must stop at once | [Close payment](#close-payment) |
| Take the shop off the website | "Switch the shop's path on or off", `off` |
| Which release runs | `https://<hosting name>/healthz`. The dashboard's says about the back end too: `off`, `on` or `away` |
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

The dashboard has its own, with its real database: a missing setting, two releases, the copy before a release, going back, restoring all of it, restoring one shop, and the back end beside it.

```
docker build -f dashboard/Dockerfile -t dashboard:rehearsal .
node tests/release/rehearse-dashboard.mjs dashboard:rehearsal
node tests/release/switch-on.mjs dashboard:rehearsal
```

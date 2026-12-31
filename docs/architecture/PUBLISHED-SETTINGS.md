# Published settings: how the dashboard reaches the shop

**Off by default.** With `SETTINGS_URL` and `SETTINGS_KEY` unset, the shop reads only its file, as before. The dashboard is in [`dashboard/`](../../dashboard/README.md); it runs on staging since 26 December 2026, and the staging shops read their settings from it.

## The path

1. The shop starts from the records in `STOREFRONTS_FILE`.
2. It asks `SETTINGS_URL/published` with `Authorization: Bearer SETTINGS_KEY`, once at the start and then every 15 seconds. The answer is `{ "storefronts": [records], "drafts": [records], "dashboard": "its own address" }`, each record in the shape of `storefrontSchema` in `src/lib/config.ts`.
3. A published record takes the place of the file's record with the same `id`, or adds a shop. When a record is no longer published, the file's record returns, or the shop closes if no file has it.

## What can't go wrong for customers

| If | Then |
|---|---|
| The dashboard is down, slow or answers with an error | The shop keeps the last settings. After a restart it reads `SETTINGS_COPY`, then its file. |
| A record breaks a rule, or names a key this server doesn't have | That record is refused whole and logged as `settings_refused`. The shop keeps the last good one. Other shops still change. |
| A record takes another shop's host and path | Refused, as above. |
| A record names another shop's key | Refused, as above. Otherwise it would show that brand's products. |
| There are hundreds of shops | Each record is checked once, so new settings hold up the pages for a fraction of a second. A test holds 400 shops under 1.5 seconds. |
| There are thousands of shops | **Not solved.** See [how many shops this can carry](#how-many-shops-this-can-carry). |

`/healthz` says where the settings came from: `file`, `dashboard` or `copy`. The shop sends the reasons for refusals back with its next request, in `x-refused`. `/healthz/shops` tells [how each shop is](#how-each-shop-is).

**Payment, sign-in and connections need the server's agreement too.** For a shop in the file, `checkoutCountries`, `payments`, `delivery`, `signIn`, `newsletter`, `medusa` and `edgeKeyEnv` stay as the file says. A new shop can be looked at but not bought from. That changes only for the shop ids named in `SETTINGS_MAY_SELL`, so a fault in the dashboard can't open payment by itself. `SETTINGS_MAY_SELL=*` names every shop, also those that don't exist yet. Then only the dashboard's own rules decide who may open payment.

For such a shop `orderEmails`, `visitors`, `discountCodes`, `shareBasket`, `buyAgain`, `returnRequests`, `quoteRequests`, `buyerDetails`, `referrals` and `marketplace` follow the dashboard too, when its record has them. When it leaves them out, the file's stay, so an older dashboard changes nothing. `search` works the same way for every shop, named there or not, because it opens nothing. `access` ([customers of other shops](CUSTOMERS-ACROSS-SHOPS.md)) does too: it follows the dashboard in every shop, and stays as the file says when left out. So does `support` ([the help page](CUSTOMER-SUPPORT.md)). `earlierShop`, `tradeRequests`, `tryCheckout`, `keepOrders`, `delivery.mixedBy`, `abroad`, and a payment's `currencies` and `chargedIn` always stay as the file says.

What a record still can't do, whatever `SETTINGS_MAY_SELL` says:

- **Name any other setting of the server.** Names of keys must end in `_MEDUSA_KEY`, `_CUSTOMER_KEY`, `_EDGE_KEY`, `_SIGNIN_KEY`, `NEWSLETTER_KEY`, `_MAIL_PASSWORD` or `_NOTICE_KEY`, and the addresses in `MEDUSA_URL`, `NEWSLETTER_URL` and `VISITS_URL`, each in its own place. A shop in the file may also use the names its file gives it.
- **Use another shop's key.** The names for Medusa, customers, sign-in and the mail password belong to one shop: the file's shops first, then the shop whose id the name begins with, then whoever used it first. Shops of the file that share a name keep sharing it. `MEDUSA_URL` and the newsletter's names are for all.
- **Send a password to a stranger.** The mail service gets the password, and the record names the mail service. So a record must name its own shop's password, such as `BLUE_DOOR_MAIL_PASSWORD` for the shop `blue-door`. The file's password goes only to the service, port and sender in the file.
- **Count visitors in silence.** New `visitors` count only once the shop has a page named `privacy` (or `privacy-policy`). Until then the record is used without them, and the dashboard is told why. The same holds for `referrals`.

## Loading one shop at a time

**Off by default. Built and tested with made-up shops, 28 December 2026; switched on on no server.** `SETTINGS_ON_DEMAND=1` turns it on, on a shop server that has `SETTINGS_URL` and `SETTINGS_KEY`. Without it everything above and below holds as written. Going back is taking the setting out and starting the server again. The dashboard needs no setting, but must be released first: an older one doesn't know the two questions.

The usual way takes in the records of all shops after every change, and answers nobody meanwhile. This way takes a shop's record when somebody opens the shop.

1. **Which shops there are.** Every 15 seconds the server sends `POST SETTINGS_URL/published/changes`. The first answer has a short line for each public shop: its name, addresses, earlier addresses and whether it is closed. Later answers have only the shops that changed. So the server knows by itself that an invented host name leads nowhere, and never asks the dashboard about one.
2. **One shop's record.** `POST SETTINGS_URL/published/shops` answers with the records of up to 20 shops, made from their own rows. With each comes what other shops have that could clash with it: an address, an earlier domain or the name of a key. Then the same rules as ever decide (`merge` in `src/lib/published.ts`). Visitors who arrive together share one question.
3. **After a change** the old record serves until the new one and its pictures are here. No visitor waits for another shop.

| If | Then |
|---|---|
| A change is being written while the server asks | It is told at the next question. Triggers in the database write down each change of a shop, page, article, menu, picture, domain, key, topic, rule for other shops' customers, closing or brand (`shop_changes`), and the question goes on from the oldest one that was still open. |
| A change is missed all the same | A record older than 10 minutes is asked for again the next time somebody opens the shop. |
| The dashboard is away or slow | The server uses the record in memory, then the last good one from the cache or the files beside `SETTINGS_COPY`, then its own file. A slow dashboard is waited for 1.5 seconds when there is an older record. |
| It is away and nobody here ever had this shop | Status 503 with `Retry-After`, not 404, so a search engine doesn't take the shop for gone. |
| A new record can't be used | As above: the last good one serves, and the dashboard is told why. |
| Thousands of shops are opened | 1,000 stay in memory. The one used longest ago makes room, never a shop of the file, and one used in the last minute only when there are 2,000. |

**The shared cache is optional.** `SETTINGS_CACHE_URL=redis://…` names a Redis that several shop servers share, so a shop opened on one is quick on the next. Without it each server asks the dashboard itself. A cache that is away, slow (over 0.2 seconds) or holds nonsense counts as empty. Every value is signed with `SETTINGS_KEY`, so nobody who can write to the cache can change a shop. Values hold only names of keys and locked keys. They leave after a week; one older than 10 minutes serves only while the dashboard is away. The client is `@redis/client`.

**Copies.** With `SETTINGS_COPY`, each shop used has a file in the folder `<SETTINGS_COPY>.shops`, and the list of shops is `_list.json` there.

**What staff and checks see.** `/healthz` counts all public shops in `storefronts` and those in memory in `loaded`. `/healthz/shops` lists all; one that isn't in memory has `loaded: false` and nothing about payment. The dashboard keeps what each server says apart, and says "Open" only once every server that has the shop took the record. When staff look at a shop that no server has, one loads it. A preview without a pass answers 403 before anybody asks the dashboard, also for a shop that doesn't exist.

**Measured** on a development computer with copies of a test shop of 14 KB (`tests/scale/one-shop.test.ts`, with a real Redis 7.0; `dashboard/tests/scale/many-shops.test.ts`, small records of 0.6 KB, without pages). By hand, not in the checks:

| | 1,000 shops | 5,000 shops |
|---|---|---|
| Usual way, after any change: the server answers nobody for | 1.0 s | 5.8 s |
| One at a time, longest such time at the start | 17 ms | 32 ms |
| One at a time, longest such time after a publish | 4 ms | 3 ms |
| From the question to the new record in use, after up to 15 s until the question | 11 ms | 10 ms |
| First visitor of a shop, without the dashboard's own work | 25 ms | 6 ms |
| Dashboard: one record / what changed | 75 ms / 6 ms | 84 ms / 7 ms |
| Dashboard: the list of all shops, once after a start; others there wait up to | 0.2 s; 0.15 s | 1.1 s; 0.7 s |
| Dashboard: pressing Publish, before and now | 1.0 s, 0.2 s | 4.2 s, 0.2 s |
| Memory of the shop's server: the list / 1,000 shops with it | 3 MB / 65 MB | 4 MB / 62 MB |
| Redis with 1,000 shops / with the list of 5,000 | 17 MB | 34 MB |

**Pressing Publish compares only the shops that could clash**, with this setting or without it: those that have to do with one of the same host names (`check` in `dashboard/src/publish.ts`). Before, two other shops that clashed with each other also stopped everybody's publishing.

**Still with all shops at once:** the dashboard's home page, its setup page, and the usual question for all records.

## How many shops this can carry

After any change in any shop, each server gets the records and drafts of **all** shops, and checks them before it answers visitors again. Measured on 27 December 2026 on a four-core machine, with copies of the pottery test shop (`pnpm test:scale`, `tests/scale/shops.test.ts`):

| Shops | Sent to each server | Nobody is answered for |
|---|---|---|
| 10 | 0.3 MB | under 0.1 s |
| 100 | 2.8 MB | 0.2 s |
| 1,000 | 28 MB | about 1.5 s |
| 5,000 | 142 MB | about 7 s |

The network and the dashboard's own work come on top. So this way is right for tens of shops. Before there are hundreds, switch to [one shop at a time](#loading-one-shop-at-a-time).

## Keys that staff type in the dashboard

A record holds the **names** of secrets. The key itself is typed on the shop's server, or comes in the record's `keys`, locked. **Off until both servers have the same `VAULT_KEY`**, at least 32 characters.

- `src/lib/vault.ts` locks and opens: AES-256-GCM, with the shop's id and the key's name as part of the lock. A value moved to another shop or name doesn't open.
- Only a key named for its shop can come this way: `BLUE_DOOR_MEDUSA_KEY` for `blue-door`. The kinds are those in the list of endings above. Addresses can't.
- A value on the server wins over a locked one with the same name.
- The shop opens a key in memory when it needs it. `SETTINGS_COPY`, the logs and `/healthz/shops` never hold an open one.
- A key in use that doesn't open refuses that shop's record alone. The shop keeps its last good record.
- After `VAULT_KEY` changes, every key must be typed again in the dashboard.

## Earlier domains

`formerHosts` lists domains a shop had before. A visitor there goes to the same path at `publicOrigin`, with status 308 and the query kept. The path must begin with the shop's `publicPath`, as on its present address. No browser may remember the redirect, because a shop that goes back to its old domain would otherwise send people round and round.

A domain that any shop uses now is never an earlier one. A file with such a clash doesn't start, and the dashboard refuses to publish it. If it reaches the shop all the same, the older shop stays open and only loses that redirect.

## Closing a shop

With `closed: true`, every page and form answers with a short page in the visitor's language: status 503, `Retry-After` one hour, `noindex`, `no-store`. The dashboard can close any shop. A shop that the file closed opens only when `SETTINGS_MAY_SELL` names it.

**Whoever has paid still gets their order.** These keep working: `/payment/return`, the waiting and order pages, private order links with their form for a return, the [help page](CUSTOMER-SUPPORT.md), Medusa's notice at `/order-placed`, and pictures. So does `robots.txt`: without it search engines would leave the whole host name. Drafts open, so staff can get the shop ready. `src/lib/closed.ts` has the list.

The Worker in front of a shop shows its own "back in a moment" page for a 503, except when the answer has `x-shop-closed`. That line is in `edge/worker.mjs`, so **release the Worker before closing a shop behind it**. Without it the shop is closed too, only with the wrong words.

## How each shop is

`GET /healthz/shops` with `Authorization: Bearer SETTINGS_KEY`, on any host name of the app. Anybody else gets 404.

```json
{ "release": "…", "settings": "dashboard", "shops": [{ "id": "blue-door", "hosts": ["…"], "origin": "https://…", "from": "dashboard", "closed": false, "pays": true, "refused": "…", "medusaOkSecondsAgo": 12 }] }
```

- `from`: whose record is in use, the `file`'s or the `dashboard`'s.
- `pays`: it is open and its record lets somebody pay. Medusa isn't asked.
- `refused`, only when there is a reason: why the last record wasn't used, or not whole ("Shown, but …"). A new shop whose first record was refused is listed with no `hosts` and an empty `origin`.
- `medusaOkSecondsAgo`: since this copy of the app last got what it asked Medusa for. Missing until the first time. A shop nobody visits asks nothing, so a high number alone is no fault.

A record holds the **names** of secrets, and never a secret that anybody could read. A key that the platform owner put into the dashboard comes along encrypted, in `keys`, by its name: `{ "BLUE_DOOR_MEDUSA_KEY": "v1.…" }`. It is locked with `VAULT_KEY`, which both servers have, and opens only for that shop and that name (`src/lib/vault.ts`). A name without an entry in `keys` is a setting on the shop's server, as before.

**Which record the shop has.** With each question the shop names the last answer it used, in `if-none-match`. The dashboard remembers what stood in it, so it says "Open" only for a record that the shop's server has taken, and shows `x-refused` otherwise. It knows this again within seconds after a restart. With more than one shop server, it knows only what the last one said, except when they [load one shop at a time](#loading-one-shop-at-a-time).

## Previews

A draft becomes one more shop at `PREVIEW_ORIGIN/<shop id>`. It has no checkout, payments or sign-in, and search engines can't list it. It opens only with a link signed with `SETTINGS_KEY`, which holds for some hours and for that one shop.

- **Beside its form.** The dashboard shows a draft in a frame. A preview allows that to the address the dashboard gives for itself in its answer, and to nobody else (`frame-ancestors`). A public shop can't be shown in any frame. The answer counts only as a plain web origin, so it can't add anything to the rule.
- **As it is now.** Each look at a draft asks the dashboard first, one question at a time and two seconds at most, so staff see what they just saved. After a save the dashboard tells the page in the frame, and the page draws itself again. The page listens to that one address.
- **Same site.** The browser keeps the pass in a cookie that it sends inside a frame only when both addresses are of one site, such as `shops.example.com` and `preview.example.com`.
- **Lists.** `PREVIEW_ORIGIN/<shop id>/lists` names the shop's categories, collections and brands, for the menus in the dashboard's forms. It needs the same pass, and a public shop doesn't have it.

## Reviews by customers

**Off for every shop** until the platform owner ticks "Customers may review what they bought" (`reviews` in the record).

1. A product's page links to `products/<name>/review`. The shop's server asks Medusa whether this visitor bought the product: the signed-in customer's orders, or the order this browser made without an account, for 30 days. The order counts once Medusa says it was delivered, or five days after it was paid, because Medusa isn't told about every delivery yet. Nothing typed in the form decides it.
2. The shop sends the stars, the words, the name the customer chose and two fingerprints to `SETTINGS_URL/reviews`. The fingerprints are made with `SESSION_SECRET`. They stop a second review and tell nobody who it was. No email, phone, address, person or order number is sent. After `SESSION_SECRET` is changed, people can't change their old reviews any more and could write a second one.
3. Every review waits until somebody with the permission `reviews.decide` shows or refuses it. A refusal needs a reason from the list, and the customer sees it. A changed review waits again. A customer can delete their own.
4. The shop asks for the approved reviews every 15 seconds and keeps them in memory, with a copy beside `SETTINGS_COPY`. Stars, averages and search data count only these. Without any, no stars show.

So **`SETTINGS_KEY` also writes now**: whoever has it can send reviews, which still wait for staff. If the dashboard is down, the shop keeps the reviews it has, and the form says that nothing was saved. At most 500 reviews wait in one shop.

## Pictures

An uploaded picture stands in a record as `own:///<fingerprint>/<width>x<height>/<name>.webp`. The shop asks `SETTINGS_URL/pictures/<fingerprint>` for it with the same key, checks it against its fingerprint, and keeps it in `shop-pictures`, beside `SETTINGS_COPY`. It fetches new ones before it uses new settings. A page shows the shop's own signed address, never the dashboard's. Without `SETTINGS_COPY` the copies are in the temporary folder and are fetched again after a restart.

Release the shop before the dashboard when a record gets something new: an older shop ignores parts it doesn't know, and can't show pictures of this kind. It also refuses a shop whose ways to pay have words in one language only, which is enough now for a shop in one language.

## The shop's own words

`src/settings/content.ts` adds a notice above every page, links in the menu and the footer, the parts of the home page in the order staff chose (`content.home`; empty means the usual page), and pages at `/<country>/<language>/pages/<name>`. Articles (`content.articles`, 200 at most) are at `/<country>/<language>/articles` and `/articles/<name>`, newest first. The shop compares each article's date with its own clock on every request, so one published with a later date appears by itself; a preview shows it early. A shop with articles links to them in its menu and footer. Text is stored as blocks, never as HTML: headings, paragraphs, lists, pictures, questions with answers, tables, quotes, buttons and rows of products (by the last part of their addresses, with today's prices). Links go to the shop or to an https address. A page without words in the visitor's language shows the shop's default language, marked as such.

### Menus

`content.menus` (`src/settings/menus.ts`) holds the menus a shop arranges itself. They are part of that shop's own record, so no shop can change another's. Staff make them in [the dashboard](../../dashboard/README.md#menus).

| Place | Where |
|---|---|
| `header` | In the header of a computer. Its links also stand in the menu that opens, because a phone has no other room for them |
| `side` | The menu that opens, in place of the categories and the header's links |
| `top` | A line above the header |
| `beside` | Beside pages and articles; below them on a phone |
| `footer` | A column at the bottom of every page, four at most, in the order they have in the record |

- `on` is `all`, `computer` or `phone`. A menu for one kind of screen comes before one for all. The limit between the two is 900 pixels.
- A link has words in each language, a place to go (`/…` in the shop, or `https://…`), and up to two levels under it. Without a place to go it is a heading. With `fill`, a link to a category shows the categories below it as Medusa has them, and one to `/categories` shows all.
- `mark` is a word of at most 12 letters after a link, such as New, in each language. The link to the open page is marked by itself (`Here` in `src/components/menu.tsx`).
- **A place without a menu is drawn as before**, from the categories and the older lists `menu` and `footer`. A header menu replaces the links of `menu`. Any footer menu replaces the design's own columns of links, on both kinds of screen.
- A design never reads these settings. It asks `navOf` in `src/components/ways.tsx`, which answers the same way for a shop with menus and one without. `src/components/styles/menus.css` draws what opens under a link; a design sets only the letters (`--way`) and the room. What opens a menu is named by `called` (at the thumb by `calledAtThumb`), so a menu with only links of staff isn't called categories.
- Tests: `tests/unit/menus.test.tsx`, and `tests/access/menus.test.ts` in all designs at four widths.

The six test shops on staging have example menus (`config/cetech-staging.json`). CETECH's own shop has none.

Four page names have a meaning of their own (`src/components/page-links.tsx`). Without the page, nothing is shown.

What pages and articles can also have:

| Setting | What it does |
|---|---|
| `former` | Names the text had before. Their addresses send visitors on (308) to the newest name, but only while customers can see the text |
| `until`, and `from` for a page | Outside these times the address answers 404, and nothing lists it. A link to it goes too: a menu leaves it out (and is as if it weren't there once all its links have gone), a text keeps its words. Read on every request, so nobody has to publish or take back anything at that hour |
| `searchTitle`, `share` | Words for search results, and for a shared link. The page's own heading stays its title |
| `parts`, for a page | Makes a landing page: the same parts as the home page, below its text |
| `topics`, `related`, `products`, for an article | Its topics, up to three to read next, and the products it is about, which then link back to it |

`content.topics` holds the shop's topics, each at `/articles/topics/<name>` once an article has it. All of this belongs to one shop's record: two shops can use the same names.

**Release order for all of the above (25 December 2026):** the shop first, then the dashboard soon after. An older shop refuses a record with a kind of block it doesn't know, and keeps the last good one. An older dashboard refuses day totals that count reading, and those are lost.

| Name | What the shop does with it |
|---|---|
| `delivery`, `returns` | Linked from every product page and the basket, by the page's own title. `returns` also from the payment page |
| `privacy` (or `privacy-policy`) | Linked from the newsletter form and the payment page |
| `contact` | Shows the phone, WhatsApp and email of the shop's record under its words, so don't write them in the page. Linked from the payment page |

The rule in `seo.returns`, which search engines read, must say the same as the page `returns`.

CETECH's page `returns` gives 14 days from receiving the goods, with the conditions of the present shop (the owner's choice, 24 December 2026). It says nothing about goods that the shop itself sends faulty or wrong; the owner chose on 26 December to leave it so for now and look at it again later. Its words and `seo.returns` stand in `config/cetech.json` and `config/cetech-staging.json`. Change all of them together; a test compares the two numbers.

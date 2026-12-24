# Published settings: how the dashboard reaches the shop

**Off by default.** With `SETTINGS_URL` and `SETTINGS_KEY` unset, the shop reads only its file, as before. The dashboard is in [`dashboard/`](../../dashboard/README.md); it is built, not deployed.

## The path

1. The shop starts from the records in `STOREFRONTS_FILE`.
2. It asks `SETTINGS_URL/published` with `Authorization: Bearer SETTINGS_KEY`, once at the start and then every 15 seconds. The answer is `{ "storefronts": [records], "drafts": [records] }`, each in the shape of `storefrontSchema` in `src/lib/config.ts`.
3. A published record takes the place of the file's record with the same `id`, or adds a shop. When a record is no longer published, the file's record returns, or the shop closes if no file has it.

## What can't go wrong for customers

| If | Then |
|---|---|
| The dashboard is down, slow or answers with an error | The shop keeps the last settings. After a restart it reads `SETTINGS_COPY`, then its file. |
| A record breaks a rule, or names a key this server doesn't have | That record is refused whole and logged as `settings_refused`. The shop keeps the last good one. Other shops still change. |
| A record takes another shop's host and path | Refused, as above. |

`/healthz` says where the settings came from: `file`, `dashboard` or `copy`. The shop sends the reasons for refusals back with its next request, in `x-refused`.

**Payment, sign-in and connections need the server's agreement too.** For a shop in the file, `checkoutCountries`, `payments`, `signIn`, `medusa` and `edgeKeyEnv` stay as the file says. A new shop can be looked at but not bought from. That changes only for the shop ids named in `SETTINGS_MAY_SELL`, so a fault in the dashboard can't open payment by itself. Names of keys must end in `_MEDUSA_KEY`, `_CUSTOMER_KEY`, `_EDGE_KEY` or `_SIGNIN_KEY`, and the address in `MEDUSA_URL`, each in its own place. No other setting of the server can be named.

A record holds the **names** of secrets, never the secrets. A new brand therefore still needs its Medusa key put on the server.

## Previews

A draft becomes one more shop at `PREVIEW_ORIGIN/<shop id>`. It has no checkout, payments or sign-in, and search engines can't list it. It opens only with a link signed with `SETTINGS_KEY`, which holds for some hours and for that one shop.

## Pictures

An uploaded picture stands in a record as `own:///<fingerprint>/<width>x<height>/<name>.webp`. The shop asks `SETTINGS_URL/pictures/<fingerprint>` for it with the same key, checks it against its fingerprint, and keeps it in `shop-pictures`, beside `SETTINGS_COPY`. It fetches new ones before it uses new settings. A page shows the shop's own signed address, never the dashboard's. Without `SETTINGS_COPY` the copies are in the temporary folder and are fetched again after a restart.

Release the shop before the dashboard when a record gets something new: an older shop ignores parts it doesn't know, and can't show pictures of this kind.

## The shop's own words

`src/settings/content.ts` adds a notice above every page, links in the menu and the footer, the parts of the home page in the order staff chose (`content.home`; empty means the usual page), and pages at `/<country>/<language>/pages/<name>`. Articles (`content.articles`, 200 at most) are at `/<country>/<language>/articles` and `/articles/<name>`, newest first. The shop compares each article's date with its own clock on every request, so one published with a later date appears by itself; a preview shows it early. A shop with articles links to them in its menu and footer. Text is stored as headings, paragraphs, lists and pictures, never as HTML. Links go to the shop or to an https address. A page without words in the visitor's language shows the shop's default language, marked as such.

# Published settings: how the dashboard reaches the shop

**Off by default.** With `SETTINGS_URL` and `SETTINGS_KEY` unset, the shop reads only its file, as before. The dashboard is in [`dashboard/`](../../dashboard/README.md); it is built, not deployed.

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

`/healthz` says where the settings came from: `file`, `dashboard` or `copy`. The shop sends the reasons for refusals back with its next request, in `x-refused`.

**Payment, sign-in and connections need the server's agreement too.** For a shop in the file, `checkoutCountries`, `payments`, `delivery`, `signIn`, `newsletter`, `medusa` and `edgeKeyEnv` stay as the file says. A new shop can be looked at but not bought from. That changes only for the shop ids named in `SETTINGS_MAY_SELL`, so a fault in the dashboard can't open payment by itself. Names of keys must end in `_MEDUSA_KEY`, `_CUSTOMER_KEY`, `_EDGE_KEY`, `_SIGNIN_KEY` or `NEWSLETTER_KEY`, and the addresses in `MEDUSA_URL` and `NEWSLETTER_URL`, each in its own place. No other setting of the server can be named. `visitors` and `tryCheckout` always stay as the file says.

A record holds the **names** of secrets, never the secrets. A new brand therefore still needs its Medusa key put on the server.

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
3. Every review waits until a publisher or the owner shows or refuses it. A refusal needs a reason from the list, and the customer sees it. A changed review waits again. A customer can delete their own.
4. The shop asks for the approved reviews every 15 seconds and keeps them in memory, with a copy beside `SETTINGS_COPY`. Stars, averages and search data count only these. Without any, no stars show.

So **`SETTINGS_KEY` also writes now**: whoever has it can send reviews, which still wait for staff. If the dashboard is down, the shop keeps the reviews it has, and the form says that nothing was saved. At most 500 reviews wait in one shop.

## Pictures

An uploaded picture stands in a record as `own:///<fingerprint>/<width>x<height>/<name>.webp`. The shop asks `SETTINGS_URL/pictures/<fingerprint>` for it with the same key, checks it against its fingerprint, and keeps it in `shop-pictures`, beside `SETTINGS_COPY`. It fetches new ones before it uses new settings. A page shows the shop's own signed address, never the dashboard's. Without `SETTINGS_COPY` the copies are in the temporary folder and are fetched again after a restart.

Release the shop before the dashboard when a record gets something new: an older shop ignores parts it doesn't know, and can't show pictures of this kind.

## The shop's own words

`src/settings/content.ts` adds a notice above every page, links in the menu and the footer, the parts of the home page in the order staff chose (`content.home`; empty means the usual page), and pages at `/<country>/<language>/pages/<name>`. Articles (`content.articles`, 200 at most) are at `/<country>/<language>/articles` and `/articles/<name>`, newest first. The shop compares each article's date with its own clock on every request, so one published with a later date appears by itself; a preview shows it early. A shop with articles links to them in its menu and footer. Text is stored as headings, paragraphs, lists and pictures, never as HTML. Links go to the shop or to an https address. A page without words in the visitor's language shows the shop's default language, marked as such.

Four page names have a meaning of their own (`src/components/page-links.tsx`). Without the page, nothing is shown.

| Name | What the shop does with it |
|---|---|
| `delivery`, `returns` | Linked from every product page and the basket, by the page's own title. `returns` also from the payment page |
| `privacy` (or `privacy-policy`) | Linked from the newsletter form and the payment page |
| `contact` | Shows the phone, WhatsApp and email of the shop's record under its words, so don't write them in the page. Linked from the payment page |

The rule in `seo.returns`, which search engines read, must say the same as the page `returns`.

CETECH's page `returns` gives 14 days from receiving the goods, with the conditions of the present shop (the owner's choice, 24 December 2026). It says nothing yet about goods that the shop itself sends faulty or wrong. Its words and `seo.returns` stand in `config/cetech.json` and `config/cetech-staging.json`. Change all of them together; a test compares the two numbers.

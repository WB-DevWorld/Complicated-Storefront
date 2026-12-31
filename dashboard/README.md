# The operator dashboard

Where staff change a shop's look, words, links, pictures, pages and front page, look at a preview, and publish. A brand also sees its own orders, customers and products here. The platform owner also sets addresses, countries, payments and connections, and adds shops and staff.

**Built and tested. On staging since 26 December 2026, and in no production.** A real staff sign-in through AccessLobby's staging passed that day. No member of staff has worked with it yet (31 December 2026). The shop doesn't need it: see [how published settings reach the shop](../docs/architecture/PUBLISHED-SETTINGS.md).

## Who may do what

| | Editor | Publisher | Platform owner |
|---|---|---|---|
| See a shop, its pages and its history | Own shops | Own shops | All |
| Save drafts, look at the preview | Own shops | Own shops | All |
| Publish, unpublish, restore | No | Look, words, links, pages, search texts | Everything |
| Publish a shop for the first time | No | No | Yes |
| Upload a picture | Own shops | Own shops | All |
| Change the words of a picture, or delete one no page shows | No | Own shops | All |
| Read reviews by customers | Own shops | Own shops | All |
| Show, refuse or answer a review | No | Own shops | All |
| Addresses, countries, payments, sign-in, connections, taking reviews or counting visits at all | No | No | Yes |
| See the day totals, from visits to orders | Own shops | Own shops | All |
| Answer [customers' questions](../docs/architecture/CUSTOMER-SUPPORT.md) | With the permission `support.answer` | Same | All |
| Say how far buying [what customers ask for](../docs/architecture/ASKED-FOR.md) is | With the permission `wants.manage` | Same | All |
| Delete a review | No | No | Yes |
| Add shops and staff | No | No | Yes |
| Put in, replace or remove a shop's keys | No | No | Yes |
| See whether a shop is ready to open | Own shops | Own shops | All |

The table shows three of the roles. Each shop has eleven ready-made ones, from Store owner to Fulfilment staff, and can make its own from the permissions in `dashboard/src/permissions.ts`. The whole list, inviting people, switching them off, and suspending a brand: [brands and their staff](../docs/architecture/BRANDS-AND-STAFF.md).

- Signing in with AccessLobby gives no access by itself. A person comes in by an invitation from somebody who runs the shop, or the platform owner adds the number that the page shows under Staff. There are no passwords.
- If the AccessLobby registration admits only approved people, a new person needs both: approval there, and a line under Staff here. Nobody gets in before that, the owner included. People find their number on their AccessLobby account page, under `/account`. Staging and production numbers differ.
- To remove a person, delete their line under Staff. That works even if nobody can reach the AccessLobby registration.
- Nobody can delete a shop. Unpublish it: the shop then uses its file again, or closes if it has none.
- Every save and publish is kept as a version with the person's name, and can be brought back.
- **What a product's page lacks** is under Products: each product shows how many of its page's parts are there, and "What their pages lack" counts it for the whole shop, with who fills each part in and where. Choose a part to see which products lack it, or download one list (CSV) with a line for each thing to do, to give to the PIM and ERPNext staff. The list of parts is `src/page-facts.ts`. Nothing is typed here: texts belong in the PIM, prices and stock in ERPNext.
- **Orders, customers and products** can be read here and not changed, by the platform owner and by people whose role in that shop says so. Amounts, the list of customers and the download are permissions of their own. They come from Medusa each time, and nothing is kept. They need `MEDUSA_URL` and `MEDUSA_ADMIN_KEY`: [how it works](../docs/architecture/BRAND-ORDERS.md).
- ERPNext, the PIM and Medusa own products, prices, stock and orders. Change them there.

## Finding your way

- The first screen, "Your work", begins with what waits for this person, each line a link to the work itself: [leading staff through the work](../docs/architecture/STAFF-WORKFLOW.md). Under it stands each shop in its own colours, whether it is public, what is left to set up, and the last changes. Every line there leads to the place in the form.
- **Set up and publish** leads from a new shop to a public one in five steps, and publishes the shop with its pages, articles and menus at once: [setting up a shop](../docs/architecture/SETTING-UP-A-SHOP.md). A new kind of page or setting that a shop needs before it opens gets a line in `partsOf` in `src/setup.ts`.
- The design is chosen from pictures. After a design changes, take its picture again: `node tests/design-pictures.mts market` (it says what it needs at the top). A new design shows a drawing until it has one.
- **Preview** shows the draft beside its form, as wide as a phone, a tablet or a computer, and new after every save. The button is there on wide screens; the one next to it opens the draft in its own tab. It needs `PREVIEW_ORIGIN`, on the same site as the dashboard.
- Under every "Goes to" is a menu of the shop's own pages, articles, topics, categories, collections and brands. A link to a page that isn't there, or isn't public yet, says so at once.
- **Name for staff** tells shops apart that customers see under one name. Every list, choice and heading shows it, and it is never published. Left empty, it follows the name, with the short name behind it when another shop this person sees has that name too (`src/called.ts`). A page that lists shops uses `forStaff`.
- **Make a copy**, under the three dots, starts a new shop with the look, menu and front page of another. Pictures, contact details, address, countries that may pay, ways to pay, search texts and connections are left out (`ownOnly` in `src/shops.ts`). A new setting that is one brand's own must be marked the same way. The owner can choose a shop's short name until it has been public once.
- Editors and publishers don't see the parts only the platform owner may change.
- A message about a refused publish names the part and the field as the form does (`src/names.ts`). A new setting needs its words there.
- The look is `src/app/(payload)/look.css`, over Payload's own, in light and dark.

## Pictures and the front page

- Upload logos, app icons, banners and pictures for pages under Pictures, or straight from the field that needs one. JPEG, PNG, WebP or GIF, up to 15 MB. Each is drawn again at 2,400 pixels at most, which removes the place and camera that phones write into photos. The mark "made with AI" stays, because Google wants that. SVG files are refused, because they can carry scripts.
- Pictures are in the database. The shop fetches each one once, keeps its own copy and serves it in small sizes, so customers never reach the dashboard.
- The front page is a list of parts under Words and links: banner, short promises, text, all categories, new products, a row for each category, one category or one collection. An empty list gives the usual page. The products in a row are Medusa's.
- A category, collection or brand can have its own picture, under Search engines. Without one, the shop shows a picture of one of its products.
- Product pictures are the PIM's, not here.

## Starting looks

Under the pictures of the designs stand three looks for the one that is chosen. A tap fills in the colours, the fonts and that design's settings. "Back to what I had" undoes it, and customers see nothing before you publish. How looks are made: [themes](../docs/architecture/THEMES.md).

## The design's own settings

Under "Look and contact", below the design: a box with the settings of that design only, once it has any. "Back to how … comes" undoes them all. They are kept when a shop changes its design and comes back. How a design gets settings: [themes](../docs/architecture/THEMES.md#to-make-a-theme).

## Search engines

- Under "Search engines", staff write titles and descriptions for the home page and for any category, collection or brand, an introduction above its products, or keep it out of search engines. What they leave empty is written from the products.
- The form says what is weak while they type, such as a title that is too long or used twice. The first screen says it for the latest draft, pages included. It is advice and never stops a publish.
- The rule for returns and the IndexNow number are the platform owner's.

## Words that mean the same

Under Words and links: one line for each group, such as `spanner, wrench`. Whoever searches for one also finds the other. What belongs there and what doesn't: [the shop's own search](../docs/architecture/SHOP-SEARCH.md#words-that-mean-the-same).

## How customers pay for delivery

Under Countries and payment, for the platform owner: with the order, to the rider, or both. One must stay on. The rider can be kept to some of Ghana's regions; a region chosen here must be switched on in Medusa too. A server follows this only for shops in `SETTINGS_MAY_SELL`. How the shop uses it: [DELIVERY-CHOICES.md](../docs/architecture/DELIVERY-CHOICES.md).

## Reviews

Customers send them from the shop, and only for what they bought. The first screen says how many wait. Show every honest one, good or bad, and refuse one only for a reason in the list. Nobody here can write a review or change a customer's stars or words. How it works: [published settings](../docs/architecture/PUBLISHED-SETTINGS.md#reviews-by-customers).

## From visits to orders

Each shop on the first screen links to its numbers: visits and what brought them, searches that found nothing, and where baskets stop. Switched on for a shop under Countries and payment. What the numbers mean and what they can't say: [measuring](../docs/architecture/MEASURING.md).

## Pages, articles and topics

- **In a text**, besides words and pictures: questions with answers, tables (copied from a spreadsheet, or typed), quotes, buttons, rows of products, the answer “In short”, hints and warnings, and sources. Products are found by a word, or by pasting their address.
- **A new text can begin with its parts**: a guide, a buying guide, a comparison, one question answered, news, a brand story, questions and answers, a rule such as delivery, or a landing page. Each part has a line that says what to write there and begins with ✎. A text with such a line can be saved and looked at, but not published. The kinds stand in `src/starts.ts`, in both languages.
- **All texts** (`/admin/texts`) is one page for a shop: what customers see, what appears or disappears by itself and when, what waits to be checked, how many places lead to each text, what could be better, how often it was opened, and what search engines are offered. The rules are in `src/overview.ts`.
- **While writing**, the form shows how the text looks in a search result and in a shared link, and names places of the shop that the text speaks of and could link to.
- **A landing page** is a page with parts, the same ones as the home page: banners, promises, rows of products, texts.
- **Topics** group articles. Each has a page of its own. Who may publish makes them; there is no draft.
- **From and until** let a text appear and disappear by itself.
- **A new name in the address** is safe: when you publish it, the old address leads to the new one.
- **Ready to be checked** puts a draft on the first page of everybody who may publish in that shop. Publishing takes the tick away. "Note for the others" is never shown to customers.
- **Search results and sharing** holds another title for search engines, and the words and picture for a shared link. Beside the form stands what would help readers and search engines. It never stops a publish.
- **How often each text is read**, what brought the readers and who went on to a product: under From visits to orders, for a shop that counts.

Two shops never see each other's texts, topics or numbers, and may use the same names (`tests/texts.test.ts`, `tests/overview.test.ts`).

## Menus

- Under Menus: each menu belongs to one shop and never moves to another. It has a place (header, the menu that opens, a line above the header, beside pages, the bottom), and is for computers, phones or both.
- **Links** are rows. Drag one by its handle: up or down for its place, sideways for its level, three at most. What is under a link goes with it. The arrow keys on the handle and the buttons in the row do the same (`src/menu-items.ts` has the steps, `src/components/menu-tree.tsx` the form).
- A link goes to a page, an article, a list of products, a product found by its name, or an https address. Without a place to go it is a heading. A category can show the ones below it by itself. A word of up to 12 letters, such as New, can stand after it.
- An empty menu offers beginnings from what the shop has: its categories, the links in its own form, its public pages (`starts` in `src/menu-items.ts`). "Add several at once" has ticks for all pages, lists and articles (`src/where-to.ts`). Undo takes back the last 50 steps, not letters.
- A row says when its link leads to a draft, or to something the shop doesn't have.
- A draft may be unfinished. Publishing names each link that isn't. Drafts show beside the form as on a computer, or on a phone for a menu that is only for phones, without the unfinished links; of two for one place, the one changed last shows.
- Only one public menu fits a place and kind of screen, and four at the bottom. Publishing a second says which to unpublish first.
- `menus.edit` saves drafts. `menus.publish` publishes, takes back, brings back an old version and deletes. Each of those leaves a line under Who did what.
- A shop without menus keeps the links under Words and links. A product search needs the shop's preview address (`PREVIEW_ORIGIN`).
- Tests: `tests/menu-items.test.ts`, `tests/menus.test.ts` (three shops, eight kinds of staff), and "makes a menu" in `tests/together.test.ts`.

## Articles

- Under Articles: a title, a summary, a picture and the text, for one shop. The same roles as pages: an editor saves drafts, a publisher makes them public.
- The address comes from the title. The date says from when customers see it, so an article can be published ahead.
- "Updated on" is set by hand, and only when the article says something new: readers and search engines see it.
- "Written by" is a person's name. Leave it empty and the shop is named as the author for search engines.
- They show at `/articles`, in the menu and the footer, and at the end of the usual home page. In a home page that staff arranged, add the part "Newest articles".

## A shop's own domain

Under Domains: add it, copy the TXT record to where the domain was bought, and the dashboard sees it by itself. Then the CNAME record brings visitors, and "Use it as the shop's address" moves the shop. Earlier addresses lead there. How it works, and switching it on: [domains](../docs/architecture/DOMAINS.md).

Under Address, the platform owner can still type any address. One that is new, not the platform's and not proven needs the tick "I checked that this address is ours", once for each publish.

## Customer accounts of new shops

Only the platform owner sees this list. It prepares a request to AccessLobby for each shop of the owner's own companies, sends it when the owner says so, and shows where it stands. The steps, and switching it on: [asking for accounts](../docs/architecture/SIGN-IN.md#asking-for-accounts-of-a-new-shop).

## Customers of other shops

Under "Customers of other shops", each shop's owner says whether other shops may name it, whether it names others, whether a sign-in from another shop is enough, and what such a customer may do. What is saved counts within about 15 seconds. How it works: [one account, many shops](../docs/architecture/CUSTOMERS-ACROSS-SHOPS.md).

## Referral partners

Under "Referral partners", staff make a code for somebody who sends customers to the shop, copy their link, and see which orders it brought. While the back end keeps the partners, staff also set what each earns, approve it, and note ERPNext's number for it. Nothing here pays anybody. The shop follows such links only once the platform owner ticks it in the shop's settings, under Countries and payment. How it works: [referrals](../docs/architecture/REFERRALS.md).

## Why Payload

[Payload](https://payloadcms.com) 3 (MIT) already has drafts, versions, translations, an editor and access rules, so we wrote only what is ours. Its add-on for several brands was left out: it scopes documents to a brand but has no permissions inside one. The rule is a few lines in `src/access.ts`, with tests. Medusa's admin holds commerce, and Matlao's admin is part of its own API, so neither could be reused for this.

## Adding a shop

Nobody has to touch a server for each shop. Two settings are needed once: the same `VAULT_KEY` on this dashboard and on the shop's server, and `SETTINGS_MAY_SELL` on the shop's server, which may be `*` for every shop. `MEDUSA_URL` here lets the dashboard check a shop against Medusa.

1. **In Medusa:** a sales channel for the shop, a publishable key for that channel, products in it, and a region with a payment provider and delivery choices for each country that may pay.
2. **Shops → New,** by the platform owner: name, look, address, languages, countries and ways to pay. Or make a copy of a shop you have. A way to pay needs its name only in the shop's own languages.
3. **Keys → New:** the shop, "Medusa", and the key. Under Connections nothing about Medusa has to be filled in.
4. **The brand's staff** add the logo, the contact details and the pages about delivery, returns, privacy and contact.
5. **Open the shop's form.** "Ready to open?" at the top says for each thing whether it is there, missing, or was not checked, what to do and who does it.
6. **Publish.** The first time is refused without an address, without a usable Medusa key, or with a country that may pay where Medusa surely offers no way to pay. The top of the form says "Open" only once the shop's server has taken the record. Otherwise it says what the server said.
7. Afterwards, `deploy/ready-to-sell.mjs` reads the open shop itself, product by product.

A shop that customers have seen before is never held back by step 6, except when you add another country that may pay.

## Keys

For the platform owner alone. Nobody else sees that there are any.

| Kind | What to do |
|---|---|
| Medusa | Paste the shop's publishable key (`pk_…`). A secret key of Medusa's admin is refused |
| Customers | Tick "Make a new key pair", and give the public half to Medusa's team for `SHOP_SIGN_IN_KEYS`. Once they say it is live, tick "use this key". Then accounts show orders and addresses |
| Sign-in | The same, and the public half goes to the shop's client in AccessLobby. Only for a client that was registered with a key |

- A key goes in and never comes out. It is kept encrypted for one shop and one name (`src/lib/vault.ts`). The list shows its kind, date, who changed it, and the last four characters of a publishable key.
- A replaced key reaches the shop with its next question, and nobody has to publish. A new pair waits for its tick, and the shop goes on without that key until then.
- A public shop's Medusa key can be replaced, not removed. A copy of a shop starts without keys.
- **When `VAULT_KEY` changes, every key must be put in again.** Keep a copy of it where the other secrets are.
- A name of a setting on the shop's server, typed under Connections, still works. A key kept here comes before it.

## Order emails, visitor statistics, discount codes, baskets and orders again

For the platform owner, under Connections and under Countries and payment. All are off. What is left empty is not in the record, and the shop server's own file decides. Read first: [order emails](../docs/architecture/ORDER-EMAILS.md), [visitor statistics](../docs/architecture/VISITORS.md), [discounts](../docs/architecture/DISCOUNTS.md), [baskets and orders again](../docs/architecture/BASKETS-AND-ORDERS-AGAIN.md), [buying as a business](../docs/architecture/BUYING-AS-A-BUSINESS.md).

## Running it

Settings: [.env.example](.env.example). It needs a Postgres database of its own and sets up its tables when it starts. The database is the only thing to back up.

```sh
docker build -f dashboard/Dockerfile .          # from the top of the repository
pnpm install --ignore-workspace && pnpm build   # in dashboard/, after pnpm install at the top
TEST_DATABASE_URL=postgres://… pnpm test        # needs both apps built, psql and Chrome
node tests/live/sign-in.mjs rehearse            # a whole staff sign-in on a pretend AccessLobby
pnpm types                                      # after changing a field
pnpm payload migrate:create <name>              # and commit what it writes
```

**A database step only adds.** The release before must still run on the changed database, because going back changes only the image. So when a field goes, take the `DROP COLUMN` lines out of the step that `migrate:create` wrote, and drop the column by hand in a step of a later release ([why](../LESSONS_LEARNED.md#a-removed-field-that-would-have-closed-the-way-back)). Waiting now: `connection_sign_in_door` in `shops` and `version_connection_sign_in_door` in `_shops_v`. Drop them once no server could go back to a release that reads them (4f45faea was one).

**Before it gets a public address,** run `node tests/live/sign-in.mjs settings.json` against AccessLobby staging. What it needs is written at the top of the file.

The first owner: copy the owner's number from their AccessLobby account page into `OWNER_PERSON_ID`, start the dashboard and sign in. If the registration admits only approved people, approve the owner's account there first.

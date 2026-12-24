# The operator dashboard

Where staff change a shop's look, words, links, pictures, pages and front page, look at a preview, and publish. The platform owner also sets addresses, countries, payments and connections, and adds shops and staff.

**Built and tested here, not deployed.** A real AccessLobby sign-in has not been tested. Until it has, give this no public address. The shop doesn't need it: see [how published settings reach the shop](../docs/architecture/PUBLISHED-SETTINGS.md).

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
| Delete a review | No | No | Yes |
| Add shops and staff | No | No | Yes |

- Signing in with AccessLobby gives no access by itself. The page shows the person's number, and the owner adds it under Staff. There are no passwords.
- If the AccessLobby registration admits only approved people, a new person needs both: approval there, and a line under Staff here. Nobody gets in before that, the owner included. People find their number on their AccessLobby account page, under `/account`. Staging and production numbers differ.
- To remove a person, delete their line under Staff. That works even if nobody can reach the AccessLobby registration.
- Nobody can delete a shop. Unpublish it: the shop then uses its file again, or closes if it has none.
- Every save and publish is kept as a version with the person's name, and can be brought back.
- Products, prices, stock and orders are not here. ERPNext, the PIM and Medusa own them.

## Finding your way

- The first screen shows each shop in its own colours, whether it is public, what is left to set up, waiting reviews and the last changes. Every line there leads to the place in the form.
- The design is chosen from pictures. After a design changes, take its picture again: `node tests/design-pictures.mts market` (it says what it needs at the top). A new design shows a drawing until it has one.
- **Preview** shows the draft beside its form, as wide as a phone, a tablet or a computer, and new after every save. The button is there on wide screens; the one next to it opens the draft in its own tab. It needs `PREVIEW_ORIGIN`, on the same site as the dashboard.
- Under every "Goes to" is a menu of the shop's own pages, articles, categories, collections and brands. A link to a page that isn't there, or isn't public yet, says so at once.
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

## The design's own settings

Under "Look and contact", below the design: a box with the settings of that design only, once it has any. "Back to how … comes" undoes them all. They are kept when a shop changes its design and comes back. How a design gets settings: [themes](../docs/architecture/THEMES.md#to-make-a-theme).

## Search engines

- Under "Search engines", staff write titles and descriptions for the home page and for any category, collection or brand, an introduction above its products, or keep it out of search engines. What they leave empty is written from the products.
- The form says what is weak while they type, such as a title that is too long or used twice. The first screen says it for the latest draft, pages included. It is advice and never stops a publish.
- The rule for returns and the IndexNow number are the platform owner's.

## How customers pay for delivery

Under Countries and payment, for the platform owner: with the order, to the rider, or both. One must stay on. The rider can be kept to some of Ghana's regions; a region chosen here must be switched on in Medusa too. A server follows this only for shops in `SETTINGS_MAY_SELL`. How the shop uses it: [DELIVERY-CHOICES.md](../docs/architecture/DELIVERY-CHOICES.md).

## Reviews

Customers send them from the shop, and only for what they bought. The first screen says how many wait. Show every honest one, good or bad, and refuse one only for a reason in the list. Nobody here can write a review or change a customer's stars or words. How it works: [published settings](../docs/architecture/PUBLISHED-SETTINGS.md#reviews-by-customers).

## From visits to orders

Each shop on the first screen links to its numbers: visits and what brought them, searches that found nothing, and where baskets stop. Switched on for a shop under Countries and payment. What the numbers mean and what they can't say: [measuring](../docs/architecture/MEASURING.md).

## Articles

- Under Articles: a title, a summary, a picture and the text, for one shop. The same roles as pages: an editor saves drafts, a publisher makes them public.
- The address comes from the title. The date says from when customers see it, so an article can be published ahead.
- "Updated on" is set by hand, and only when the article says something new: readers and search engines see it.
- "Written by" is a person's name. Leave it empty and the shop is named as the author for search engines.
- They show at `/articles`, in the menu and the footer, and at the end of the usual home page. In a home page that staff arranged, add the part "Newest articles".

## Why Payload

[Payload](https://payloadcms.com) 3 (MIT) already has drafts, versions, translations, an editor and access rules, so we wrote only what is ours. Its add-on for several brands was left out: it scopes documents to a brand but has no publisher role, and only one kind of document here belongs to a brand. The rule is a few lines in `src/access.ts`, with tests. Medusa's admin holds commerce, and Matlao's admin is part of its own API, so neither could be reused for this.

## Adding a shop

1. The other teams first: a sales channel and key in Medusa, products from the PIM and the Bridge.
2. Put the shop's keys on the shop's server, with names such as `NEWSHOP_MEDUSA_KEY`.
3. Shops → New. Under Connections, write those names, never the keys.
4. Publish. It can be looked at, but nobody can pay until its short name is in `SETTINGS_MAY_SELL` on the shop's server.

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

**Before it gets a public address,** run `node tests/live/sign-in.mjs settings.json` against AccessLobby staging. What it needs is written at the top of the file.

The first owner: copy the owner's number from their AccessLobby account page into `OWNER_PERSON_ID`, start the dashboard and sign in. If the registration admits only approved people, approve the owner's account there first.

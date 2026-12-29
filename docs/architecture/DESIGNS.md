# Designs: how one shop looks different from another

A shop's record names its design in `brand.design`. Changing it changes the whole shop: no code, no release, no restart when the record comes from the dashboard.

**This is how it works today.** The owner decided on 24 December 2026 that each theme becomes its own design system with its own settings: [themes](THEMES.md). Until then, build designs as below, and add no new option to `designs/shared.ts` that a part of the design's own could carry.

| Name | Look |
|---|---|
| `market` | A busy shop with many departments: a bar in the shop's colour, round category pictures with counts, and products in one joined table. A shop that names no design gets this one |
| `studio` | Soft and rounded, with large pictures. In a shop without categories its few products stand in one sliding row, and one of them is shown up close unless staff wrote words for the home page. An article without a picture shows the first product it is about. Its product page, lists, basket, checkout and settings are a [theme's](THEMES.md#what-works-now) |
| `bloom` | Light and elegant, for beauty and care |
| `volt` | For electronics: a grey header with a wide menu that opens under the mouse, rounded panels, the basket as a small cart beside the price, and on a phone a drawer with the search. A banner without a picture shows products instead. Products with a lower price get a place of their own on the front page, once there are four of them, with a last day only when it is the same for all. Its product page is [a theme's own](THEMES.md#what-works-now) |
| `folio` | Bold colour and square corners, for books. A banner without a picture shows covers of new products instead. On a computer the menu is as wide as the page: the categories, what is in the one under the mouse or the keyboard, and the newest products. On a phone it has two tabs where the menu holds categories, and one list where it holds none, and the way to the checkout stays above the bottom bar. In a shop without categories the passing words name its brands. Its product page and settings are a [theme's](THEMES.md#what-works-now) |
| `clay` | Earthy and handmade, for pottery and crafts |
| `atlas` | Clear and international: thin white cards, one strong bar in the shop's header colour, pale circles behind small drawings, and every fact beside the product. From the owner's own picture of a product page. Goes best with the fonts `plex-sans`. The first [theme](THEMES.md) with a folder of its own |

A design whose stylesheet is still empty has the plain, usual look.

The colours, fonts, logo, words and links of a shop work with every design.

## How it works

1. `Shell` writes the name on the page: `<html data-design="studio">`.
2. `src/components/designs/<name>.css` holds the design. Every rule starts with `[data-design="<name>"]`, so one design never changes another. A unit test checks this. `atlas` and `folio` keep their styles in `src/themes/<name>/styles/`, with one `[data-design="<name>"] { … }` around everything: `atlas` one file for each kind of page, `folio` one for its lists and `base.css` for the rest.
3. `designs/styles.tsx` asks for that one stylesheet, on the server, so it is in the page's head and works without scripts. A shop never downloads another design.
4. `designs/index.ts` lists the parts a design draws with its own HTML: the header, the footer, the phone's bottom bar, `Title` (the heading of a row), and on the home page `Lead` (the top, with the banners staff put first), `Categories`, `Shelves` (products of the first categories), `Newest` (the newest products, with the categories and collections staff put right behind them, which it may show in the same place), `Scene` (two banners further down, when the first leads to a category), `order` (what follows when staff arranged nothing), `many` (products in a row), `kinds` (categories shown), `rails` (categories `Shelves` gets, none in a shop without categories) and `stories` (articles); and `CategoryTop`, the top of a category's page. `Written` is a page staff wrote; `contact` says whether it is the one with the ways to reach the shop (Volt: panels and cards). `Shelf` is a row of the main categories above all products and above a search's results, also before anything is searched for. `Stories` is a list of articles, on the home page, on the page of all articles and after an article (Clay: ruled rows with a button). `Slides`, `Tabs` and `Drops` (menu rows that open) are there for every design. A design that draws `Categories` gets `examples` (a product of each, for its picture) and `counts` (how many products each has), in `Lead` too. A part it doesn't list is the usual one. It may also draw the whole home page (`homes`), with the parts staff arranged in `content.home`. Bloom and studio do, and atlas through its theme ([themes](THEMES.md)). Short promises (`.promises`) are the same list in every design; give them another look in the stylesheet.

A theme can draw its header, footer and bottom bar in its own folder instead (`src/themes/<name>/frame.tsx`, [how](THEMES.md#to-make-a-theme)); then it has no line for them here. Atlas, Volt, Folio, Bloom and Studio do. Folio also draws `Closing` there, its newest articles between every page and the footer.

The header, the menu that opens and the footer take their links from `navOf` (`src/components/ways.tsx`), so that [a shop's own menus](PUBLISHED-SETTINGS.md#menus) work in every design.

A tile or circle of a category, collection or brand takes its picture from `pictureFor(shop, lang, kind, handle, example)` in `src/media/pictures.ts`: the one staff chose, or else one of the example product.

## Rules for a design

- Start with the tokens in `styles/base.css` (`--radius`, `--card`, `--line`, `--gap` and the rest), then the classes that need more. New classes then follow by themselves.
- Take colours from the shop's record through `--primary`, `--on-primary`, `--link`, `--accent`, `--header` and `--on-header`. An operator may choose any colour, and these keep words readable.
- The basket, checkout, account, forms, addresses and search-engine data are the same in every design. Only their look may change. A [theme](THEMES.md#to-make-a-theme) may draw its own basket and checkout pages, with the same forms.
  During the checkout (`.phases` is on the page) the design's header, lower bar, newsletter and footer are hidden, and `.calm` shows the way back, the shop's name and help. On a narrow screen the order is one line, `.inshort`, that opens.
  The step names are `.way`, the two columns `.till`, the basket's table `.bag`, the checkout's numbered parts `.part` (`data-at` says now, done or later), the order in short `.sum`, and the basket at the side `.tray` (`src/components/basket/`, `src/components/checkout.tsx`, `src/components/checkout-view.tsx`, `styles/checkout.css`).
- Every form still works without scripts, and the speed marks in `docs/plan/PASS-MARKS.md` hold.
- Our own code and pictures only. A shop we look at for ideas is never copied.
- Print an email address with `Email`, or `WithEmail` for words that hold one (`src/components/email.tsx`). Cloudflare rewrites a bare address, and the link then opens nothing.

## Parts every design has

| Part | What a design may style | How it works |
|---|---|---|
| Basket button on a card | `.act`, under the card's link | A form with `data-add`. `ShopHelper` in the country layout sends it and opens the basket at the side; without scripts it goes to the basket |
| Card | `.pics` (two pictures), `.kind` (category), `.was` and `.off` (a sale in Medusa), `.act .icon` (hidden), `.stock`, `.act .many`, `.sku` | `designs/shared.ts` says for each design which of these a card has. `.maker` is the author (the specification with the code `author`), or else the brand |
| Filters | `.filters` with `.near` (categories) and `details.part`; `.ends` (price), `.narrow`, `.tools`, `.each`, `.perrow` | `designs/shared.ts`: beside or above the list, folded or open, how many in a row to choose from, whether the words about the list come after it (`after`), and whether its heading stands in the bar above the products (`titled`). On phones they come in from the side. "On sale" is there only while Medusa has a sale on something in the list |
| A page with a list | `.said-after` | `<ListView>` (`catalogue/list-view.tsx`) puts heading, words and products in the order the design asks for. Categories, brands, collections, search and all products use it In market these words stand in a band at the end of the page, with the price list and the brands as buttons. |
| All categories, all brands | `.kinds`; `.brandlist`, `.letters` | A category has a picture, a count and its first six subcategories (hidden on phones). From 24 brands on they stand under their first letter, with a box to find one |
| Products where a page would end empty | `.rail` | `<NewRow>`: the newest products, on an empty saved, compare or search page, under a quick order not yet written, under a short list of brands, and on a product with nothing like it |
| Short promises under the buying form | `.promises.small` | `designs/shared.ts`, `promises`: the ones staff wrote for the front page. Nothing shows when they wrote none |
| A banner without a photo | `.still` | `Banner` takes `still`: a picture of a product it leads to. Market gives it one in its opening; a photo from staff always comes first |
| A product without a photo | `span.pic` | A drawn parcel on a plain ground, from `styles/catalogue.css`. A design with a stand-in of its own switches the parcel off, as folio does |
| A page that doesn't exist | `.nothing.missing`, `.ways-on` | Next draws `not-found.tsx` with every page and tells it nothing about the shop, so it holds both languages and CSS shows the page's own. `<WaysOn>` in the country layout holds the links and only shows after it |
| A closer look, on market's home page | `.spotlit`; `.pairing` with `.along`; `#makers-row` | One product whose description lists at least three points, beside three others of its narrowest category that has them. Alone and wide where none has. Under it all, the brands when there are three or more. Neither appears without the data |
| Whether the store is open | `.opennow` | `<OpenNow>` with `openHoursOf` (`lib/signals.ts`). The browser writes it by the clock where the store is, so a kept page is never wrong. It says nothing on the shop's days without delivery, because those are mostly holidays. Market has it in its header on computers |
| What a price is for | `.unit` on a card | "/ pair", from `kindOf` (`commerce/extras.ts`). Nothing for goods sold by the piece |
| A few facts on a card | `.few` | `designs/shared.ts`, `facts`: the choices and the first specifications, under the card while a mouse or the keyboard is on it. The card needs `overflow: visible` |
| Rows that slide | `.rail.slide` with `--row`, `.arrows` with `.back` and `.on` | `designs/shared.ts` names the designs. `<Arrows>` works for anything that scrolls sideways: put it right after the row |
| Product page | `.gallery` with `.slides`, `.thumbs` and `.arrows`; `.facts` with the ids `description`, `specs`, `files` and `videos`; `.under`, `.jump` | `designs/shared.ts`: the facts beside the picture or under it, open, folded or in panels from the side, and a row of links to them. `tucked` (market): the description and up to eight specifications stand under the picture (from 700 pixels up, so on a tablet too), inside `.product.tucked > .told`, and only a longer table goes below in `.under` |
| What the PIM says beside the words and the table | `.brief`, `.highlights`, `.asks`, `.goes-with` | `extrasOf` (`commerce/extras.ts`) reads the summary, key features, model, uses, questions and what goes with a product. `ProductView` draws them for market, and the other designs on their own pages. Each part stays away until the PIM sends it. What goes with a product isn't repeated in the rows below |
| Delivery on the product page and in the basket | `.sending`, in the basket inside `.sum` | `<Sending>` and `<SendingBasket>`. The names, prices and times come from Medusa: for a small order on the product page, for what is in it in the basket. Nothing shows where Medusa offers no choice or nobody can order |
| Categories below a category | `.subs.below`, or `.subs.seen` with a picture and a count | `designs/shared.ts`, `pictured` |
| Quick view | `.peek` on a card, `.quick` for the window | Any link to a product with `data-quick` opens it. `.seen` holds the pictures to slide through, `.told` the words, `.tags` the code and category |
| Search while typing | `.hints`, under the search box | `<SearchForm>` from `header.tsx` is the search box. Use it wherever a design puts one. A search sent without a connection waits and runs when it is back (`src/pwa/waiting-search.ts`) |
| Numbers in the header and the bottom bar | `.badge` | `<BasketCount>` and `<KeptCount>`. Nothing shows for none. Comparing has no place in a bottom bar: it is in the menu, and Market and Volt give its place to WhatsApp in a shop that has it |
| Quick order | `.lines`, `.sizes` | `/quick-order`: a pasted list becomes one form for the basket. Lines found by a code are rows; a line found by its words is a `.guess`, a question the customer answers |
| Buying bar on computers | `.follow` | Comes up when the buying form has scrolled away, with the quantity, save and compare |
| Save and compare | `.keep`, in `.peek` on a card | `<Keep>`. The lists stay in the browser; `/saved` and `/compare` draw them |
| Details of a product | `.facts`; in bloom `.openers` and `.drawer` | `<Fold>`. A section below the buying form, or in bloom a panel from the side, opened above it. Either way the words are on the page and need no scripts |
| Bloom's home page | `.strip`, `.more` | The strip under the opening repeats the titles of the shop's own promises and has a stop button; without promises there is no strip. A long text of the shop's own folds behind "Read more" and works without scripts |
| Colours | `.swatch`, `.dots` on a card | Only for plain colour names, always beside the name |
| Stars and reviews | `.rating`, `.stars` and `--star`; `.reviews` on the product page | `<Stars>` shows nothing for a product without a review. A card of your own needs it too |
| Looked at before | `.recent`, on the product page | Kept in the browser |
| Articles | `.story` for a card, `.stories` for the grid, `.reading` for the page | `<HomeArticles>` stands at the end of the usual home page, or where staff put it. A design that draws its whole home page adds it. It draws nothing while a shop has no articles |
| Words staff write | `.written`; in it `.table`, `.asked`, `.quote`, `.chosen` | Products in a text are the design's own cards, three beside each other at most |
| Topics | `.topics` | Links above the articles, and under one article |
| Landing pages | the parts of the home page, in their usual form | `<PageParts>` draws them. A lone `.banner` then has the whole width: look at it in your design |
| Buy now | `.buy .go` | A second button in the buying form. On phones `.go` is the bar at the bottom, and the quantity stays on the page |
| Newsletter sign-up | `.news`, above the footer | Shows only in a shop with a newsletter list |

A design that draws its own card keeps these by using the same two attributes, and takes its prices and facts from `cardsOf()` ([themes](THEMES.md#what-works-now)). `offered()` in `catalogue/offer.ts` says what can be ordered: price, stock, seller, and whether it may be sent to the country.

## Adding one

1. The name and its label in `DESIGNS`, in `src/settings/brand.ts`.
2. `designs/<name>.css` and `designs/<name>.style.ts`, copied from another design, and a line in `designs/styles.tsx`.
3. A line in `designs/index.ts`.
4. In the dashboard, a migration (`pnpm payload migrate:create <name>`), because it stores the choice as a fixed list. Its labels come from `DESIGNS`. A font pair works the same way, with `FONTS`.

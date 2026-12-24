# Designs: how one shop looks different from another

A shop's record names its design in `brand.design`. Changing it changes the whole shop: no code, no release, no restart when the record comes from the dashboard.

| Name | Look |
|---|---|
| `market` | A busy shop with many departments: a bar in the shop's colour, round category pictures with counts, and products in one joined table. A shop that names no design gets this one |
| `studio` | Soft and rounded, with large pictures |
| `bloom` | Light and elegant, for beauty and care |
| `volt` | Bold and technical, for electronics |
| `folio` | Bold colour and square corners, for books |
| `clay` | Earthy and handmade, for pottery and crafts |

A design whose stylesheet is still empty has the plain, usual look.

The colours, fonts, logo, words and links of a shop work with every design.

## How it works

1. `Shell` writes the name on the page: `<html data-design="studio">`.
2. `src/components/designs/<name>.css` holds the design. Every rule starts with `[data-design="<name>"]`, so one design never changes another. A unit test checks this.
3. `designs/styles.tsx` asks for that one stylesheet, on the server, so it is in the page's head and works without scripts. A shop never downloads another design.
4. `designs/index.ts` lists the parts a design draws with its own HTML: the header, the footer, the phone's bottom bar, and on the home page `Lead` (the top, with the banners staff put first), `Categories`, `Shelves` (products of the first categories), `order` (what follows when staff arranged nothing), `many` (products in a row) and `kinds` (categories shown). A design that draws `Categories` gets `examples` (a product of each, for its picture) and `counts` (how many products each has), in `Lead` too. A part it doesn't list is the usual one. It may also draw the whole home page (`homes`), with the parts staff arranged in `content.home`. Bloom does.

## Rules for a design

- Start with the tokens in `styles/base.css` (`--radius`, `--card`, `--line`, `--gap` and the rest), then the classes that need more. New classes then follow by themselves.
- Take colours from the shop's record through `--primary`, `--on-primary`, `--link`, `--accent`, `--header` and `--on-header`. An operator may choose any colour, and these keep words readable.
- The basket, checkout, account, forms, addresses and search-engine data are the same in every design. Only their look may change.
  The step band is `.way`, the two columns `.till`, the order in short `.sum` (`src/components/checkout.tsx`, `styles/checkout.css`).
- Every form still works without scripts, and the speed marks in `docs/plan/PASS-MARKS.md` hold.
- Our own code and pictures only. A shop we look at for ideas is never copied.

## Parts every design has

| Part | What a design may style | How it works |
|---|---|---|
| Basket button on a card | `.act`, under the card's link | A form with `data-add`. `ShopHelper` in the country layout sends it and says so in `.said`; without scripts it goes to the basket |
| Fuller card | `.stock`, `.act input`, `.sku` | Only for the designs named in `designs/cards.ts`: the stock under the name, how many beside the button, the product code below it |
| Quick view | `.peek` on a card, `.quick` for the window | Any link to a product with `data-quick` opens it |
| Search while typing | `.hints`, under the search box | `<SearchForm>` from `header.tsx` is the search box. Use it wherever a design puts one |
| Quick order | `.lines`, `.sizes` | `/quick-order`: a pasted list of codes or names becomes one form for the basket |
| Buying bar on computers | `.follow` | Comes up when the buying form has scrolled away |
| Save and compare | `.keep`, in `.peek` on a card | `<Keep>`. The lists stay in the browser; `/saved` and `/compare` draw them |
| Colours | `.swatch`, `.dots` on a card | Only for plain colour names, always beside the name |
| Stars and reviews | `.rating`, `.stars` and `--star`; `.reviews` on the product page | `<Stars>` shows nothing for a product without a review. A card of your own needs it too |
| Looked at before | `.recent`, on the product page | Kept in the browser |
| Articles | `.story` for a card, `.stories` for the grid, `.reading` for the page | `<HomeArticles>` stands at the end of the usual home page, or where staff put it. A design that draws its whole home page adds it. It draws nothing while a shop has no articles |
| Buy now | `.buy .go` | A second button in the buying form. On phones `.go` is the bar at the bottom, and the quantity stays on the page |
| Newsletter sign-up | `.news`, above the footer | Shows only in a shop with a newsletter list |

A design that draws its own card keeps these by using the same two attributes. `offered()` in `catalogue/offer.ts` says what can be ordered: price, stock, seller, and whether it may be sent to the country.

## Adding one

1. The name and its label in `DESIGNS`, in `src/settings/brand.ts`.
2. `designs/<name>.css` and `designs/<name>.style.ts`, copied from another design, and a line in `designs/styles.tsx`.
3. A line in `designs/index.ts`.
4. In the dashboard, a migration (`pnpm payload migrate:create <name>`), because it stores the choice as a fixed list. Its labels come from `DESIGNS`. A font pair works the same way, with `FONTS`.

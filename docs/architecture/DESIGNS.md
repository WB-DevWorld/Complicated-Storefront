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
4. `designs/index.ts` lists the parts a design draws with its own HTML: the header, the footer, the phone's bottom bar, and on the home page `Lead` (the top, with the banners staff put first), `Categories`, `Shelves` (products of the first categories), `order` (what follows when staff arranged nothing) `many` (products in a row) and `kinds` (categories shown). A design that draws `Categories` gets `examples` (a product of each, for its picture) and `counts` (how many products each has), in `Lead` too. A part it doesn't list is the usual one.

## Rules for a design

- Start with the tokens in `styles/base.css` (`--radius`, `--card`, `--line`, `--gap` and the rest), then the classes that need more. New classes then follow by themselves.
- Take colours from the shop's record through `--primary`, `--on-primary`, `--link`, `--accent`, `--header` and `--on-header`. An operator may choose any colour, and these keep words readable.
- The basket, checkout, account, forms, addresses and search-engine data are the same in every design. Only their look may change.
- Every form still works without scripts, and the speed marks in `docs/plan/PASS-MARKS.md` hold.
- Our own code and pictures only. A shop we look at for ideas is never copied.

## Adding one

1. The name and its label in `DESIGNS`, in `src/settings/brand.ts`.
2. `designs/<name>.css` and `designs/<name>.style.ts`, copied from another design, and a line in `designs/styles.tsx`.
3. A line in `designs/index.ts`.
4. In the dashboard, a migration (`pnpm payload migrate:create <name>`), because it stores the choice as a fixed list. Its labels come from `DESIGNS`. A font pair works the same way, with `FONTS`.

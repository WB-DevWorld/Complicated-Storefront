# Job lists

Somebody says "paint a room", gives the size, and gets everything it takes as one list to put in the basket. The page is `/<country>/<language>/jobs/<name>`.

**State on 29 December 2026:** built, and **off in every shop**: a shop without `jobs` in its record has no such page. Tried with a pretend Medusa in all seven designs. Not tried with real products, and nobody who paints for a living has checked the numbers.

## What the customer sees

1. Boxes for length, width and height, or the area of the walls; doors, windows, coats, and whether the ceiling is painted too.
2. Each thing the job takes, with a real product, the packs to buy, today's price and stock, a button that takes it off the list, and other products to choose instead.
3. The total, and one button that puts it all in the basket.

Everything is in the address, so a list can be sent to somebody, and it works without scripts: the size is a form, and each change is a link. The prices are read again whenever the address is opened.

What can't be bought is said and stays out of the total: not sold here, out of stock, not enough in stock for this job, not sent to this country, or no word on the pack about how much is in it.

## How it counts

The arithmetic is in `src/commerce/job-amounts.ts`, with no page and no shop in it. Its tests are in `tests/unit/jobs.test.ts`.

- **Area.** Walls are twice length plus width, times height, less the doors and windows. A typed area comes before the measures, and doors and windows are taken off it too.
- **Amount.** Area × coats × (1 + spare) ÷ how far one litre goes.
- **How far a litre goes** comes from the product: the specification with the PIM's code `coverage`, such as "12 m² per l" ([the facts of paint](product-kinds/matrix.csv)). Of a range the lower end counts. When the product says nothing, an assumption counts, and the page says so beside the amount.
- **What a pack holds** comes from its size ("4L", "750 ml"), its name, or the facts `net_volume`, `net_weight` and `net_amount`. A gallon is counted as the smaller, American one. A pack that doesn't say is never guessed.
- **Packs.** Every mix of sizes is compared, and the cheapest one that is enough and in stock is taken, with the public prices for many. Of two that cost the same, the one that leaves less over. Two colours never fill one need. A need of more than 2,000 steps of the smallest size is counted a little coarser: never too little, at worst not quite the cheapest.
- **Words.** Amounts are rounded up to a half or a whole and called "about". The page says that it is an estimate, and to read the label.

The page starts with the products the shop named by code, in that order, and then goes by price. So where the cheapest brush isn't the one to recommend, name the right one.

## What we assume, and from where

Each figure can be changed for a shop and a job. Read on 25 December 2026.

| Assumed | Ours | Sources |
|---|---|---|
| Wall paint, m² for each litre and coat | 10 (`covers`) | [Dulux Trade, a matt for walls: up to 13](https://www.duluxtradepaintexpert.co.uk/en/products/dulux-trade-essentials-walls-matt) · [Behr: 23 to 37 m² for a gallon](https://behr.ca/how-to/interior/determine-how-much-interior-paint-to-buy), which is about 6 to 10 a litre · [This Old House: 350 to 400 square feet for a gallon](https://www.thisoldhouse.com/painting/21015154/how-much-paint-do-i-need), about 9 to 10 · [Gamma: 6 to 8](https://www.gamma.be/fr/conseils-bricolage/a/quantite-litres-peinture-m2) · [Castorama: 5 to 20, written on the tin](https://www.castorama.fr/idees-et-conseils/calculer-votre-besoin-en-peinture/CF_CPRD_npcart_100567.art) |
| Primer, m² for each litre | 8, in the example | [This Old House: 200 to 300 square feet for a gallon](https://www.thisoldhouse.com/painting/21015154/how-much-paint-do-i-need), about 5 to 7 · [Gamma: 10 to 12](https://www.gamma.be/fr/conseils-bricolage/a/quantite-litres-peinture-m2) |
| A door, a window | 1.9 and 1.4 m² (`assume`) | [Behr's averages](https://behr.ca/how-to/interior/determine-how-much-interior-paint-to-buy) |
| Spare | 10% | [Castorama](https://www.castorama.fr/idees-et-conseils/calculer-votre-besoin-en-peinture/CF_CPRD_npcart_100567.art) |

The sources differ by three times, so 10 is a middle and not a truth. With the spare it works out at 9. **RECOMMENDED:** a shop whose customers paint bare or rough walls sets `covers` to 8 or less, and the PIM fills in `coverage` for every paint, which ends the question.

## Switching it on for a shop

1. Copy a job from [the examples](job-lists/examples.json) into `jobs` in the shop's record in the server's file. `src/settings/jobs.ts` says what every field means, and a wrong record stops the start.
2. Put the shop's own categories and product codes in. A category counts with everything below it. `having` narrows it by a fact, such as `{ "code": "finish", "values": ["Matt"] }`. The names in the examples are made up.
3. Link to it from the menu or a banner, as `/jobs/paint-a-room`. Nothing links to it by itself.
4. Try a small room and a large one, and read the list with somebody who paints.

Another job, such as tiling or waterproofing, is another entry and no code. `asks` says which boxes it needs: with none, it asks for a floor. A part goes by the area, in litres, kilos or m² (tiles that say "1.5 m² per pack"), or by pieces, so many or so many for every so many m². Up to 40 products are looked at for one part.

## Search engines

The page of a job is offered to search engines, in the languages its title is written in, and is in the sitemap. A list for one room is not: it says "noindex" and names the job's page as the original.

## What is missing

- **A form in the dashboard.** The next step. The record's shape is ready (`src/settings/jobs.ts`). The dashboard needs a field "Jobs" in a shop, with the parts as rows, products and categories picked from Medusa, and a line in `dashboard/src/record.ts`. Until then the shop keeps the file's jobs whatever the dashboard publishes, and a draft shown on the preview address has none. Once the form exists, take `jobs` out of `hold()` in `src/lib/published.ts`, and out of the two lists in `dashboard/tests/settings.test.ts`.
- **Real products.** The answer is only as good as the shop's categories, sizes and coverage.
- **Feet and gallons** as input. The page takes metres.
- **A French reader.** The French words were written by a machine, like the shop's others.

# Product pages for every kind of product

What a shopper must be able to see, choose and filter for each kind of product, what our page does today, and what is missing. The owner asked on 24 December 2026 that a business can sell any kind of product through these shops. **How sure:** the state of our code is **VERIFIED** on 24 December 2026 by reading it. The lists of facts are **RECOMMENDED**: drawn from the sources below, and not tried with shoppers.

## What this is, and what it isn't

| Subject | Where |
|---|---|
| Fields that every product page needs, and who supplies them | [Issue 121](https://github.com/WB-DevWorld/Complicated-Storefront/issues/121). Its rows count for every kind and are not repeated here |
| What each kind of product adds to that, seen by the shopper | This page |
| Families, names of facts, units and the rules for approval | The PIM's team: [157 ready-made kinds and 308 details](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/contracts/PRODUCT_KINDS.md) on 25 December, covering all of Google's categories. **That is the only list.** Our kinds and labels only describe what shoppers ask, and carry its codes |
| What all teams agree on | [Issue 124](https://github.com/WB-DevWorld/Complicated-Storefront/issues/124) for the shop, [CETECH-ERPNext issue 157](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/157) for the data |
| How Medusa sells it | Medusa's team, [their findings](https://github.com/WB-DevWorld/Complicated-Storefront/issues/121#issuecomment-8040504703) |

The full tables are files that open in any spreadsheet:

- [kinds.csv](product-kinds/kinds.csv): 59 groups of kinds, with the PIM kinds each one describes (all but `services` and `bundles`, which are ways of selling), the shopper's questions, pictures and files, words beside the button, and how it is sold.
- [matrix.csv](product-kinds/matrix.csv): 905 lines, one for each fact of each kind: the PIM's code for it, whether it is needed and when, whether customers choose or filter by it, whether it can differ by version, and its name for search engines and in Google's product data.

A fact without a PIM code is one that the PIM's list doesn't have. That is a question to its team, not a new name.

`python3 -m unittest tests.test_product_kinds` checks that the two fit together.

## The idea

**One set of facts, one usual page, a few ways of buying.** No kind needs a template of its own. A part appears when its facts are there and stays away when they aren't, so a new kind of product needs data and no code. That alone isn't enough: trials with 180 versions and with a used car showed that the way of choosing matters as much. So the page may be arranged in three ways: **pick one** (usual), **pick many** (a table of sizes) and **ask first** (a machine or a car). Which one is a mark of the PIM's family.

**What all teams agreed on** is in [the decision record](../decisions/every-kind-of-product.md). Where it or issue 124 differs from this page, they are newer.

| Level | Meaning |
|---|---|
| `must` | Without it a careful shopper can't decide, or buys the wrong thing. It is our advice to the PIM, whose own short list of must-have details decides what may be approved |
| `if` | The same, when the condition beside it is true |
| `should` | Helps to choose and saves questions |

Four rules hold for every kind:

1. **A missing fact is left out.** Never "N/A", never a guess, never a figure copied from a similar product.
2. **What changes with the choice belongs to the version:** price, stock, pictures, barcode, weight, and any fact marked `may_differ_by_version`.
3. **A choice is something the customer picks.** A quantity price is not a choice. Used and new goods never share one product. Used goods that a customer wouldn't mind swapping for another from the same shelf may be versions of one product.
4. **What could spoil the purchase stands beside the button,** and in the basket too: an item's faults, what isn't in the box, who must install it, who may not use it, what can't come back.

## The kinds

| Kind | A shopper asks | Chooses between | Always needs |
|---|---|---|---|
| **Screws, bolts, nails, anchors** (`fastener`) | Which size, for what material, and how many do I get? | size, finish or coating, how many pieces | type, material, size, finish or coating, sold by |
| **Hand tools** (`hand_tool`) | Is it the right size, and will it last? | size, how many pieces | type, size, material |
| **Power tools** (`power_tool`) | Is it strong enough, does it run on my power, and what is in the box? | power, battery, what is in the box | type, model, power, voltage and frequency, plug, speed, what is in the box, warranty |
| **Machines and engines** (`machine`) | Will it do my work, on what power or fuel, and who repairs it? | output, single or three phase, engine, what is in the box | type, model, output, voltage and frequency, weight of the product itself, size and weight packed, warranty, what is in the box |
| **Blades, bits, discs and abrasives** (`accessory_tool`) | Does it fit my tool and cut my material? | size, grade or class, how many pieces | type, size, works on, fits or works with |
| **Boards, sheets, tiles, timber and metal bars** (`building_sheet`) | How much do I need for my area, and how is it brought? | size, thickness or gauge, colour, finish or coating | type, material, size, thickness or gauge, sold by |
| **Cement, plaster, grout and fillers** (`building_mix`) | How many bags for my job? | amount in one pack, colour | type, amount in one pack, what it is for, coverage, mixing |
| **Paint, stain and varnish** (`paint`) | What does the colour really look like, and how much do I need? | colour, amount in one pack, finish or coating | type, base, colour, finish or coating, amount in one pack, coverage, drying time and time to the next coat |
| **Glue, sealant, tape and solder** (`adhesive`) | Will it hold my materials, and in wet or heat? | amount in one pack, colour | type, works on, amount in one pack, what it is for |
| **Cleaners, solvents and other chemicals** (`chemical`) | What is it for, is it safe, and how strong is it? | amount in one pack, scent | type, what it is for, amount in one pack, hazard signs and words, how to use it |
| **Pest, weed and farm chemicals** (`pesticide`) | Does it kill what I have, and is it allowed and safe? | amount in one pack | type, works against, active ingredient and strength, amount in one pack, how to use it, hazard signs and words, registration number of the authority |
| **Pipes, fittings, taps and pumps** (`plumbing`) | Does it fit my pipe? | size, connection, finish or coating | type, material, connection |
| **Cables, sockets, switches and breakers** (`electrical`) | Is it rated for my load, and is it safe? | size, current or load rating, colour, length | type, current or load rating, voltage and frequency, standard it meets |
| **Solar, inverters, batteries and power supplies** (`power_supply`) | What can it run, for how long, and what else must I buy? | output, energy stored, voltage and frequency | type, model, output, voltage and frequency, warranty, what is in the box |
| **Locks, hinges and fittings for doors and furniture** (`lock`) | Does it fit my door or drawer, and which way does it open? | size, finish or coating, left or right hand | type, size, material, finish or coating |
| **Protective gear and fire safety** (`safety`) | Does it protect against my risk, and to which standard? | size, colour | type, what it protects against, and class, standard it meets, size |
| **Lamps and light fittings** (`lighting`) | Will it fit, and how bright is it? | power, colour of the light, lamp fitting | type, light, power, colour of the light, voltage and frequency |
| **Large appliances** (`appliance_large`) | Does it fit my space, what does it use, and who installs and repairs it? | capacity, colour, power | type, model, capacity, size, voltage and frequency, plug, energy label, warranty, needs installing, and by whom, size and weight packed |
| **Small appliances** (`appliance_small`) | Is it strong enough, and does the plug fit? | colour, power, capacity | type, model, power, voltage and frequency, plug, what is in the box, warranty |
| **Phones and tablets** (`phone`) | Is it new, unlocked and genuine, and who honours the warranty? | storage, colour, memory (RAM) | model, storage, memory (RAM), screen size, battery, SIM, networks, system, condition, what is in the box, warranty |
| **Computers, parts and networking** (`computer`) | Is it fast enough, and what exactly is inside? | processor, memory (RAM), storage, colour | type, model, condition, what is in the box, warranty |
| **Televisions, sound and electronics** (`tv_audio`) | How big is it, does it stream, and is a bracket in the box? | screen size, colour | type, model, what is in the box, warranty |
| **Cameras, optics and security cameras** (`camera`) | What can it see, and does it work with what I have? | what is in the box, colour | type, model, resolution, what is in the box, warranty |
| **Cables, chargers, cases and spare parts for devices** (`accessory_device`) | Does it fit my model? | fits or works with, colour, length | type, fits or works with |
| **Software, digital goods and vouchers** (`software`) | What do I get, how does it reach me, and will it work here? | licence, edition, publisher and year, region it works in | type, licence, how it arrives, region it works in, what it needs to run |
| **Clothing and clothing accessories** (`clothing`) | Which size am I, what does it feel like, and how does it look worn? | size, colour, pattern | for whom, age group, size, size system, colour, body or item measurements for each size, fabric, with % |
| **Shoes and their parts** (`shoes`) | Which size in my system, and what is it made of? | size, colour | for whom, age group, size, size system, inside length for each size, upper, lining and sole, colour |
| **Bags and luggage** (`bags`) | How big is it, and what fits inside? | colour, size | type, size, material, colour |
| **Jewellery and watches** (`jewellery`) | What is it really made of, and is it genuine? | size, metal and purity, colour | type, metal and purity, size |
| **Wigs, extensions and hair tools for them** (`hair`) | Is it human hair, how long and how full is it, and will the cap fit? | hair length, colour, density, cap size and lace | human or synthetic hair, hair length, texture, colour |
| **Skin, hair and body care, make-up and perfume** (`cosmetic`) | Is it right for my skin or hair, what is in it, and is it genuine? | shade, amount in one pack, scent | type, amount in one pack, ingredients, in full, how to use it |
| **Medicines, supplements and sexual health** (`medicine`) | Is it right and safe for me, and may this shop sell it? | strength, form and pack, how many pieces | strength, form and pack, active ingredient and strength, how to use it, who should not use it, registration number of the authority, shelf life left on delivery, or best before, needs a prescription |
| **Medical devices, mobility and first aid** (`medical`) | Does it fit me, is it approved, and how do I use it? | size, colour | type, medical device class or certificate, how to use it, what it is for |
| **Food and drink** (`food`) | What is in it, how fresh is it, and how much is it for a kilo? | amount in one pack, scent, how many pieces | type, amount in one pack, ingredients, in full, allergens, country of origin, how to store it, shelf life left on delivery, or best before |
| **Alcohol, tobacco and what goes with them** (`alcohol_tobacco`) | Is it genuine, how strong is it, and may I buy it? | amount in one pack, how many pieces | type, amount in one pack, minimum age to buy, country of origin |
| **Furniture** (`furniture`) | Does it fit through my door and in my room, and must I build it? | colour, material, size | type, size, material, colour, needs assembling, size and weight packed |
| **Kitchenware, decoration and household goods** (`homeware`) | How big is it, what is it made of, and can it go in the dishwasher? | size, colour, how many pieces | type, size, material |
| **Bedding, curtains, rugs and cloth** (`textile`) | Will it fit my bed or window, and how much cloth do I need? | size, colour, pattern | type, size, fabric, with %, colour |
| **Plants, seeds and soil** (`plant`) | Will it grow here, and when do I plant it? | amount in one pack, how many pieces | plant and variety, amount in one pack |
| **Pet food and supplies** (`pet`) | Is it right for my animal's size and age? | size, amount in one pack, scent | type, animal |
| **Live animals** (`live_animal`) | Is it healthy and is the seller honest? | breed, sex and age | animal, breed, sex and age, vaccinations and papers |
| **Baby and toddler goods** (`baby`) | Is it safe, and right for my child's age and weight? | size, colour, how many pieces | type, age it is for, standard it meets, material |
| **Toys, games and party goods** (`toy`) | What age is it for, and is it safe? | colour, type | type, age it is for, warning about small parts, what is in the box |
| **Sports, fitness, camping and cycling** (`sport`) | Is it my size and level, and will it hold me? | size, colour, weight of the product itself | type, size, material |
| **Books, music and films** (`book_media`) | Is it the right edition, language and format? | format, edition, publisher and year | type, author or artist, format, language |
| **Office, school and craft supplies** (`stationery`) | How many are in the pack, and which size? | how many pieces, colour, size | type, how many pieces |
| **Musical instruments** (`instrument`) | Is it right for my level, and what do I need besides? | colour, size, left or right hand | type, material, what is in the box, level |
| **Vehicles** (`vehicle`) | What is its history, is duty paid, and what doesn't work? | colour, model and trim | make, model and trim, year, condition, kilometres driven, gearbox, fuel, import duty paid, registered here, state of a used item, faults and changed parts |
| **Vehicle parts** (`vehicle_part`) | Does it fit my car? | position on the vehicle, original, other maker or used, how many pieces | type, fits, original, other maker or used, condition |
| **Tyres, wheels and vehicle batteries** (`tyre`) | Does it fit my wheel or car, and how old is it? | tyre size, load and speed, output | type, condition |
| **Oils, fluids, car paint and car care** (`vehicle_care`) | Is it the right one for my engine or paint? | amount in one pack, thickness of the oil, colour | type, amount in one pack, what it is for |
| **Art, collectables and memorials** (`art`) | Who made it, is it an original, and what state is it in? | size | artist or maker, and year, original or copy, number of the edition, size, material |
| **Religious and ceremonial goods** (`ceremonial`) | Is it right for our tradition, and will it come in time? | size, colour | type, material, size |
| **Tickets** (`ticket`) | When and where is it, and can I give it back? | event, place, date and seat | event, place, date and seat, how it arrives |
| **Adult goods and weapons** (`restricted`) | May I buy it here, and how discreet is it? | size, colour | type, minimum age to buy, material |
| **Gas, fuel and lamp oil** (`fuel`) | Is it safe, and can you deliver it? | amount in one pack | type, amount in one pack, hazard signs and words, what it is for |
| **Shop, office, hotel and factory equipment** (`business`) | Will it carry the work, and what does it cost for many? | size, colour, how many pieces | type, size, material |
| **Laboratory, science and medical supplies for professionals** (`laboratory`) | Is it the right grade, and may I have it? | size, purity and grade, amount in one pack | type, what it is for |
| **Spare parts and accessories for appliances and machines at home** (`spare_home`) | Does it fit my machine? | fits or works with, size | type, fits or works with |

## Ways of selling

These go across all kinds.

| Way of selling | The page says | Where it stands |
|---|---|---|
| **Used, refurbished or opened goods** | Condition beside the price, the faults, changed parts, pictures of the very item. A used item is one of one: its own product. Never a version of the new one | Nothing brings a condition today. The page, the filter and the search data for it are missing |
| **Packs, boxes and cartons** | How many pieces, and the price of one | Built. Packs stay off until Medusa counts a pack and its pieces together |
| **By the metre, yard, kilo or square metre** | What one unit is, the smallest amount, the steps, the width of the roll | The unit's name is read by the new page. The smallest amount and the steps aren't built |
| **Bundles and kits** | Every part with its number of pieces, and what must still be bought | Medusa can sell one (tested by its team). The PIM has packs of one item only, and our page has no list of parts |
| **Needs or goes with** | Hose for the regulator, battery for the bare tool | The new page reads it. The PIM's list is in work |
| **Made to order, cut or printed** | The customer's own measures, text or file, the time it takes, no return | No field for the customer's own words in the page, basket or order |
| **Codes, files and tickets** | How and when it arrives, for which region, no return once shown | Our checkout always asks for a delivery. Medusa sells them once they have no delivery profile and no stock count (tested by its team) |
| **Services: installing, repair, hire** | What is included, where, when, and a price or a request | Not built. Installing beside an air conditioner is the first case worth having |
| **Look first, then pay** | Vehicles, animals, property | The WhatsApp button is there. An enquiry kept in a system isn't |
| **Property, jobs and work wanted** | Not goods at all | Left out on purpose. They need a model and pages of their own |

## What our shop lacks

In order of worth for the effort, once the facts arrive. "Size" is the work in this repository.

| # | What is missing | Effect | Way out | Who | Size |
|---|---|---|---|---|---|
| 1 | Yes-or-no facts were dropped | A page never said "Inverter: Yes" | Repaired with this document | Shop | Done |
| 2 | A fact with several values was printed several times, and a comparison showed only the last | "Works on: Wood" and "Works on: Metal" on two lines | Repaired with this document | Shop | Done |
| 3 | Facts belong to the whole product, never to one version | Weight, power or load of the chosen size is missing or wrong | Read specifications of the version first. Needs R2 | Shop, after R2 | Small |
| 4 | Nothing says new, used or refurbished | A used phone can't be sold honestly | **Built on 28 December 2026,** ahead of R1: a product that isn't new says so under its price on every card, before the basket button and in the basket, and search engines get `itemCondition`. The filter comes by itself with the detail `condition` (`src/lib/condition.ts`). A word the shop doesn't know counts as used, and where nobody said anything, nothing is claimed | Shop; the detail itself needs R1 | Done |
| 5 | No place for a warning beside the button | "Battery not included", "needs installing", "not for children under 3" are found too late | One table of codes and values that count as notices, for the page and the basket. A safety detail that the table does not know counts as one. **Built on 28 December 2026** ([how](#what-to-know-before-buying)) | Shop | Done |
| 6 | No price of one kilo, litre or metre | Sizes can't be compared | Work it out from the amount in the pack (`netcontent`), show it under the price. **Built on 28 December 2026** for litres and kilos ([how](#the-price-of-a-litre-or-a-kilo)). Metres wait for R10 | Shop | Done, but for metres |
| 7 | Filters know only exact words | "1.5 kW" and "1500 W" are two boxes, and nobody can ask for 1 to 2 kW | From-to filters for numbers, one unit for each fact. Needs R4 | Shop, after R4 | Medium |
| 8 | The six filters are chosen by how many products carry a fact | Useless filters can push out useful ones | Follow the PIM's own marks for filters and comparison. Needs R4 | Shop, after R4 | Small |
| 9 | Long facts have no place of their own | Ingredients, directions and nutrition squeeze into a table's cell | A fact over 120 characters, or on several lines, stands under its name over the whole width and keeps its lines, so nutrition reads as on the label. Over 600 characters or 12 lines it is folded (`src/components/catalogue/fact.tsx`). **Built on 28 December 2026** in all seven designs, looked at with pretend facts at 390 and 1280 pixels | Shop | Done |
| 10 | No size guide | The main reason clothes and shoes come back | The detail `size_chart` stands as a table under the sizes, with the chosen size marked (`src/commerce/size-guide.ts`). It is read only when every line follows the PIM's form, "S: chest 88, waist 70". Otherwise the text stays among the details as it was written, because a wrong measure sells a wrong size. Sizes stand from small to large, unless somebody set an order in Medusa: at one price they stood as L, M, S. **Built on 28 December 2026** in all seven designs. In centimetres only. A shared table needs R5 | Shop | Done, but for R5 |
| 11 | No answer to "does it fit my car, phone or machine?" | The wrong part is bought | Text and part numbers first. A search by car later. Needs R6 | Shop, after R6 | Large |
| 12 | Many versions: 180 of them drew 63 buttons above the basket button | The page fails though every fact is there | Twelve choices of a group stand on the page, with the chosen one among them. From 16 choices on, the rest folds under "See all", with a field that finds one (`src/components/catalogue/values.tsx`). The table for several sizes at once was there already ("Order several kinds at once"). **Built on 28 December 2026** in all seven designs, tried with 63 lengths at 390 and 1280 pixels | Shop | Done |
| 13 | Filters knew the product, not the version, and not the choices | A shirt whose size M is sold out was found under "size M, in stock". Nobody could filter by a colour that is a choice | Each version with a price is in the shop's record with its choices, price and stock, and one version must have everything that is asked for (`narrowed` in `src/lib/catalogue.ts`). The card then shows and opens that version. A choice and a detail of the same name are one filter, under the detail's code. Two details of one name keep the choice apart, under its own name. Sizes stand from small to large. The choice of a pack is no filter. **Built on 28 December 2026**. Weight or power of one version still waits for R2 (row 3) | Shop | Done |
| 14 | Filters use a fact's name, not its code | A renamed fact breaks every shared address | Addresses now use the PIM's code (`s.voltage=`), and the shopper reads the name. A fact without a code keeps its name. **Built on 28 December 2026**, before the Bridge's switch for specifications was ticked | Shop | Done |
| 15 | Colours are dots for plain names only | Paint, make-up and hair have dozens of shades | A small picture for each shade, and a search field when there are many. The variant's picture is there already. The search field was built on 28 December 2026 (row 12), the small picture not yet | Shop | Medium |
| 16 | No smallest amount or step on the page | Cloth and cable by the metre, goods by the dozen | The amount box follows `cetech_order_rule`, once Medusa enforces it (row 53). Prices, sorting and quick order need R10 | Shop, after Medusa | Small |
| 17 | No age check, and no switch for goods that need a licence | These goods can't be sold lawfully | Such kinds stay out of every shop until this is built and a lawyer has answered. Needs R7 | Owner first, then shop | Medium |
| 18 | Search engines aren't told the state, model, age group, size system, unit price or ISBN | Fewer shoppers find the goods | Add each to `src/seo/structured.tsx` when its fact arrives | Shop | Small |
| 19 | A code, file or service can't be bought | Checkout asks everybody for a delivery | Skip delivery when nothing in the basket travels. Needs R8 | Shop, after R8 | Medium |
| 20 | The customer can't give measures, a name to print or a file | Goods made to order can't be sold | A field on the product page that goes with the basket's line to the order | Shop, Medusa, Bridge | Medium |
| 21 | No bundle of several products | Kits show their parts only as text | A list of parts with links. Needs R9 | Shop, after R9 | Medium |
| 22 | One-of-a-kind goods look like any other | Nobody knows that there is only one, and the page ends when it is sold | "One only", and a page that says "Sold" for a while | Shop | Small |
| 23 | A warranty would be printed without saying who gives it | A promise nobody made | Show `warranty` only together with `warranty_by` (maker, seller or both). **Done on 25 December** in `specificationsOf` (`src/lib/catalogue.ts`), so no page, list, filter or search of any theme shows one without the other | Shop | Small |
| 24 | A picture that was taken down leaves the browser's broken-picture sign in the basket, at checkout and on orders | Baskets and orders keep the old address. Tried on staging on 25 December with pictures that fail: the basket still works | Our empty picture box when an address fails, decided once in `src/media/picture.tsx`. **Built on 27 December**, with a test in a real browser for lists, product pages, the basket and checkout | Shop | Small |
| 25 | Our own copies of a picture that was taken down stay | `/media/...` answers could be kept for a year by browsers and by the network in front of the shop, so a picture taken down for a legal reason could still be seen | Empty those copies when a picture is taken down, and say in the runbook who does it. Needs a word from the PIM about what was taken down. **The shop's own part was built on 27 December:** once the original answers 404 or 410, our copies are gone [within two days](PHONES-SPEED-PICTURES.md#when-a-picture-is-taken-down), and [the runbook](../runbooks/HOSTING.md#when-a-picture-must-go) says how to do it at once. **Still open:** an original that stays online after it was unpublished. Agreed on [DonLoft issue 122](https://github.com/WB-DevWorld/DonLoft/issues/122): by hand at first, later a signed message from the Bridge and a list the shop reads once a day. The list decides | Shop, PIM | Medium |

## What to know before buying

A shopper reads "battery not supplied" or "flammable" before the button for the basket, never only in the table further down.

- **One table decides:** `src/commerce/notices.ts` names the PIM's codes that count, and the values that need no notice, such as "battery supplied: yes". It works in every language because it goes by code.
- **Unknown means shown.** A detail in the PIM's safety group that the table doesn't name becomes a notice. Ordinary ones, such as a certificate, are listed there as ordinary.
- **Every design shows all of them,** right before its button, whole and in the same order: dangers first. A test fails for a theme that leaves them out.
- **The basket shows them again** under the product's name, because a card or quick order puts goods there without the page. A text over 160 characters is folded there under its name.
- If the products can't be read while the basket is drawn, the basket stands without notices. It is never lost for them.

**VERIFIED** on 28 December 2026 with a pretend product, at 390 and 1280 pixels, in all seven designs. **Not tested:** with a real product from the PIM, because the Bridge's switch for specifications is still off, and with shoppers.

## The price of a litre or a kilo

`src/commerce/unit-price.ts` works it out, and every design shows it under the price.

- **The amount** comes from the size the customer chose, when that choice is named "Net volume", "Net weight" or "Amount inside". Otherwise it comes from the detail `net_amount`, `net_volume` or `net_weight`, in that order. A pack counts all its pieces. The Commerce Bridge's list for Google goes by the same three details.
- **A choice named only "Size" counts for nothing.** A kettle of 1.7 L isn't sold by the litre. So paint shows its price per litre only when its sizes are entered under one of those three names.
- **All sizes of a product are priced by the same amount:** a litre or a kilo, or 100 ml or 100 g when the largest holds no more than 250.
- **Nothing is shown** when the text isn't one plain amount, when the size is exactly one litre or kilo, or for gallons and pounds.
- **Not in the data for search engines.** By [Google's page](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing), read on 28 December 2026, the unit price stands inside `priceSpecification`, and that is ignored where the offer also has a plain `price`, which other readers rely on. Google gets the amount from the Bridge's list.

**VERIFIED** on 28 December 2026 with pretend products, on a phone's width in all seven designs. **Not tested:** with a real product from the PIM.

## What we ask the other teams for

Nothing here changes a row of issue 121.

| # | What | Suggested form | Today | Who |
|---|---|---|---|---|
| R1 | Condition, with a grade and the known faults | `condition`, `condition_grade`, `known_faults` | Built in the PIM, not merged on 24 December | PIM, Bridge |
| R2 | Facts that differ by version | `cetech_specifications` on the variant, with only what differs | Agreed, to build | PIM, Bridge |
| R3 | The answer "the maker doesn't say" for a must-have detail | The codes that a person answered so, sent beside the specifications | Agreed, to build | PIM, Bridge |
| R4 | The kind of each fact, and the PIM's marks for filters and comparison | `type`, `filterable`, `comparable` beside the present names. Numbers as numbers where shoppers compare | The PIM has them, and speed, torque, flow and noise are numbers since 24 December. The Bridge doesn't send them | Bridge |
| R5 | A size guide for a brand and garment | `size_chart` is text for one product | A table shared by products comes later | PIM |
| R6 | What a part fits: make, model, years, engine | A list of its own, outside the product's metadata, with an address that answers "which parts fit this car" | Text in `fits` for now | PIM, Medusa, later |
| R7 | "Not released" for goods with an age limit, licence or registration | By shop and country, checked again before payment | Agreed in outline. The owner decides whether such goods are sold | Owner, PIM, Medusa |
| R8 | Goods, service or something digital | A mark now, selling later | Agreed, to build | PIM, Bridge |
| R9 | Sets made of several products | A list of products and amounts | To build, after the rest | PIM, Bridge |
| R10 | For goods by length or weight: the unit sold, the usual unit, and how many make one | On the variant | Agreed, to build. The unit is chosen before the first stock, because ERPNext refuses a later change | PIM, Bridge |
| R11 | Names and values of facts in each language | As agreed in row 72 of issue 121 | After the opening | Bridge |
| R12 | How the family travels: motorbike, car or truck | For Delivery HQ, which decides the delivery | The PIM has it. The Bridge doesn't send it | Bridge, Delivery Engine |
| R13 | The specifications in the family's order | For the few facts beside the button, in place of a second list of highlights | Asked | PIM, Bridge |
| R14 | The code of each group, beside its name | `group_code` in each line of `cetech_specifications` | Not asked yet. The shop reads it when it comes. Until then it knows the safety group only by its English name, so under a translated name an unknown safety detail would not become a notice | Bridge |

## Rules of law we met

**Not legal advice. A lawyer must confirm them before a shop relies on them.**

| Where | What we read |
|---|---|
| Ghana, Electronic Transactions Act 2008 (Act 772), section 47 | An online seller gives its name, address and phone, a sufficient description, the full price with transport and taxes, the time of delivery, and the rule for returns |
| Same Act, section 49 | A consumer may cancel within 14 days of receiving goods and pays only the direct cost of sending them back. Exceptions include food, goods made to order, perishable goods, opened software and recordings, newspapers and books. |
| Ghana, labels of food, medicine and similar goods | Name, amount, ingredients, dates, batch, origin, maker's address, directions and storage, in English |
| Ghana, energy labels | Needed on many appliances, lamps, solar goods and batteries. We found no rule about showing them online |
| Nigeria, consumer protection | Price in naira, what it is, who made it, contents, expiry and safe use. Second-hand and repaired goods must be named so |
| Both | Medicine, pesticide, alcohol, tobacco and weapons have rules of their own that we did **not** read in full. Those kinds stay off |

## Claims we checked

The brief came with advice from several tools. This is what held.

| Claim | Verdict | What we found |
|---|---|---|
| Google's list has over 5,500 end categories | Wrong | The list of 21 September 2021 has 5,595 categories. 4,719 are end categories, under 21 main ones |
| Every product must have a barcode (GTIN) | Wrong | Google asks for the one the maker gave. Goods without one use brand and part number. Never make one up. But goods whose maker did give one can be refused without it, so "has none" and "not known yet" are two answers |
| A pack needs a barcode of its own | Only if the maker gave it one | A pack that the shop makes carries the single product's barcode, and the number of pieces as `multipack`. A maker's own box gets no `multipack` |
| Google's category must be given, and be an exact end category | Wrong | It is optional. Google finds one itself. A precise one helps for clothes, alcohol and similar |
| Google demands a price of one kilo or litre | Wrong | Optional, unless a country's law asks for it |
| Colour, size, age group and sex are needed for clothes | Right | For free listings, and for ads in several countries |
| Used goods need their condition | Right | Also for refurbished goods. New is assumed only when nothing is said |
| Stars may be shown before the first review | Wrong | No review, no stars, neither on the page nor for search engines. Our shop does this already |
| Every type of product needs its own page template | Not needed | One usual page serves all 59 kinds, arranged in three ways of buying: pick one, pick many, ask first |
| Google decides which facts a product needs | Partly | Google's list sorts goods and names a few facts. What a shopper must know comes from the goods and the law |

## Where it comes from

- Google's [product data specification](https://support.google.com/merchants/answer/7052112), its [rules for merchant listings](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing) and its category list of 21 September 2021.
- The public pages of cetechbpa.com, flairoc.com, jiji.com.gh, jiji.ng, jumia.com.gh and jumia.com.ng on 24 December 2026, read as examples of what shoppers there see and use. Facts only; no texts or pictures were taken. We read samples, not every category.
- The code of this repository, `cetech_pim`, `cetech_commerce_bridge` and `CETECH-ERPNext` on the same day.

**What we saw there.** Jumia puts seller, return rule, warranty and delivery by place beside the button on every page, and what is in the box below. Jiji leads with the condition and the place, and asks different facts for each category. Some products we opened on Jumia lacked facts that this page calls `must`, such as the ingredients of a food and the size of a fridge.

## Keeping it true

- A new kind, or a fact that shoppers keep asking about: change the CSV files and the table here in one pull request.
- When the PIM's codes change, change them in `matrix.csv`. They were read on 24 December 2026, before they were merged there.
- When a gap is closed, take its line out here and add the part to [Data and interfaces](DATA-AND-INTERFACES.md).

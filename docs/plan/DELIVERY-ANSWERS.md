# Delivery: answers to D1, D2 and D3

From the Delivery Engine project, 24 December 2026, updated 25 December (Ghana time). These answer section 6 of [the requests](REQUESTS-TO-TEAMS.md).

| # | Answer | State |
|---|---|---|
| D1 | **Yes: the CETECH shop charges the same Ghana delivery prices as Matlao for the opening** | **Decided by the owner, 25 December 2026, 18:36.** Three small differences between the owner's words and what is built are named below |
| D2 | A proposal for the first countries, with dollar prices | **Proposal only.** Nothing here may be shown to customers until the owner decides |
| D3 | Goods that can't go abroad, by category | **Draft for the PIM**, from carriers' published rules |

## D1. Delivery inside Ghana

### The choices as built in Medusa

| Choice | `type.code` ends with | Price |
|---|---|---|
| Same day, Greater Accra, paid before 3:00 pm | `-delivery-same-day` | GHS 80. Free from GHS 10,000 of goods; a free order goes the same day only when paid before 1:00 pm, otherwise the next working day |
| Next day, Greater Accra, ordered by 5:00 pm | `-delivery-next-day` | GHS 50. Free from GHS 10,000 of goods |
| Outside Greater Accra, by bus | `-delivery-station` | GHS 30 to an Accra bus station the customer chooses. The station calls with its own fare, which the customer pays the station |
| Pick up | `-pickup` | Free |

The owner's yes covers these four choices. It does not cover "Paid to the rider", delivery abroad (D2), or any change on production, which needs its own yes.

### How it compares with what is built

Read on 25 December in CETECH Medusa's `main` (`f57be45`, also on its staging branch) and this shop's `main` (`505167d`). All four prices match. These points differ, or are not enforced:

| Point | The owner's terms | As built |
|---|---|---|
| Free delivery, exactly GHS 10,000 | Orders **over** GHS 10,000 | From GHS 10,000, so an order of exactly 10,000 is free too |
| Same day, 3:00 pm | **Order** before 3:00 pm | **Paid** before 3:00 pm. For next day the owner has since chosen "paid" |
| The clock | 3:00 pm, 5:00 pm, and 1:00 pm for a free same-day order | Shown to the customer, not checked by Medusa. Staff apply the times |

The same is true on the Matlao shop. If the owner wants any of them changed, it is changed at Medusa for both shops.

**Production is not checked by us.** Medusa's team reports that its set-up ran there on 23 December with these prices. Before the opening, please run its `scripts/check-delivery.mjs` with this shop's key.

### Delivery days: Monday to Saturday

The owner decided on 25 December 2026: **delivery days are Monday to Saturday** (18:37), next day ordered on a Sunday before 5:00 pm arrives on Monday (19:09), and next day must be **paid** by 5:00 pm (19:11). For manual Mobile Money, that is when staff confirm the payment. Saturday after 5:00 pm gives Monday too: that is the Delivery Engine team's reading, and the owner can still object. The Bridge counts this way for the delivery date in ERPNext, except Saturday after 5:00 pm, where it still gives Tuesday; its team is asked to change that before 2 January. The customers' words don't yet, on this shop or on Matlao, because both show Medusa's:

| The customer pays | What should happen | What the words say today |
|---|---|---|
| Next day, Friday after 5:00 pm | Monday | "The next working day", and after 5:00 pm "a day later". Saturday plus a day reads as **Sunday** |
| Next day, Saturday by 5:00 pm | Monday | "The next working day". Right, if the customer knows Saturday counts and Sunday doesn't |
| Next day, Saturday after 5:00 pm | Monday | "A day later" than Monday reads as **Tuesday** |
| Next day, Sunday by 5:00 pm | Monday | "The next working day". Right |
| Next day, Sunday after 5:00 pm | Tuesday | "A day later". Right |
| Same day, Sunday before 3:00 pm | Monday | "Delivered today". **Promises a Sunday** |

**At Medusa**, for both shops. Asked of its team on 25 December. It goes to staging first, and its team asks the owner before production:

- Next day: "Inside Greater Accra, delivered the next working day for orders paid by 5:00 pm. Orders paid after 5:00 pm go one working day later; on a Saturday they still arrive on Monday. We deliver Monday to Saturday. Free on orders of GHS 10,000 or more."
- Same day: "Inside Greater Accra, delivered today for orders paid before 3:00 pm from Monday to Saturday; later orders go the next working day, and so do orders paid on a Sunday. We deliver Monday to Saturday. Free on orders of GHS 10,000 or more paid before 1:00 pm; a free order paid later goes the next working day."

**In this shop** (`src/text/commerce.ts`, `src/lib/delivery.ts`):

| Text | English | French |
|---|---|---|
| `nextDayBody` | Paid by 5:00 pm. Later orders go one working day later; on a Saturday they still arrive on Monday. We deliver Monday to Saturday. | Commande payée avant 17 h. Après, elle part un jour ouvrable plus tard ; le samedi, elle arrive quand même lundi. Nous livrons du lundi au samedi. |
| `sameDayBody` | Paid before 3:00 pm, or before 1:00 pm when this delivery is free. Later orders, and orders paid on a Sunday, go the next working day. We deliver Monday to Saturday. | Commande payée avant 15 h, ou avant 13 h quand cette livraison est gratuite. Après, ou le dimanche, elle part le jour ouvrable suivant. Nous livrons du lundi au samedi. |
| `lateDay` | , or it goes one working day later | , sinon départ un jour ouvrable plus tard |
| New, always in sight with the choices | We deliver Monday to Saturday. | Nous livrons du lundi au samedi. |

- `cutOff` looks for "orders after … go a day later". Let it also accept "orders paid after …" and "go one working day later": `(?:later orders|orders (?:paid )?after [\d: apm.]+) go (?:a day|one working day) later`. We ran `shortFor` with the new Medusa words: with this pattern it says what happens after 5:00 pm. Without it nothing breaks, but the short line for next day says only "Pay before 5:00 PM."
- No French speaker has checked the French.
- **Public holidays:** the owner has not spoken about them. The Bridge skips the days in the selling company's holiday list, so staff may see a later day than the customer expects.

### What we tested

On 24 December, on a throwaway local Medusa from CETECH Medusa's `6a3b246`, with a made-up product and each channel's own key. The storefront team then saw the prices and free delivery work on its own staging shop on 24 December, with baskets only ([its note](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285)).

| Test | Result |
|---|---|
| "CETECH Next.js shop" selling Consolidated Businesses (`cb`), as the seed sets it | All the choices show, at the same prices as on the Matlao channel |
| Goods worth GHS 1,000, 9,000 and 10,000 | Same day 80, 80, 0. Next day 50, 50, 0. Bus 30 each time |
| Free same day chosen at GHS 10,000, then the basket cut to 9,000 | The delivery price goes back to 80 by itself |
| The channel changed to sell CETECH (`cetech`) only, with `channel-company.ts` | Only CETECH's choices show, at the same prices. The Matlao channel is unchanged |

So M4 needs no new delivery set-up, whichever of these two companies is chosen in E3. A third company needs its own location, made with `add-company.ts`.

### What still has to be done

| # | What | Who |
|---|---|---|
| 1 | ~~Hide the old "Delivery" choice~~ (codes ending in exactly `-delivery`). **Done** in `src/lib/delivery.ts`. It is switched off in Medusa later, for all channels at once, on the owner's word | Storefront |
| 2 | ~~Ask for the bus station~~. **Done:** it is required for delivery by bus and sent in the second address line. By the Bridge's code it also reaches ERPNext; not tried with an order | Storefront |
| 3 | **Show the description** under each choice, as the page does now. It carries the cut-off times. Medusa does not check the clock or whether the address is in Greater Accra: staff do | Storefront |
| 4 | ~~French~~. **Done.** No French speaker has checked the words yet | Storefront |
| 5 | If E3 chooses CETECH: its stock location on production still has the address "To be confirmed". The seed can now fill it ([CETECH_Medusa PR 50](https://github.com/WB-DevWorld/CETECH_Medusa/pull/50), merged), but must not run there for it until the owner confirms the address | Medusa, with the owner |
| 6 | ~~Run the seed on production~~. Ran on 23 December, by Medusa's team. Still to do: the check from outside, above | Medusa |
| 7 | **Delivery days.** Change the words as above, so that nothing promises a Sunday | Storefront and Medusa |

### A note on manual Mobile Money

**Not a decision that this shop will take it.** The shop's record lists no payment methods yet. If manual Mobile Money is ever added here, the shop needs a waiting screen like Matlao's: the 15-minute hold with a countdown, one extension, then the transaction ID and a screenshot. An order paid this way is **not paid** until staff confirm it. The calls are in CETECH Medusa's [MANUAL-MOMO.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/MANUAL-MOMO.md).

## D2. Delivery outside Ghana: a proposal

**Nothing is decided.** This does not hold up the opening in Ghana.

### What we propose

| Question | Proposal |
|---|---|
| First countries | United Kingdom, United States and Canada. Others see prices and can't pay yet |
| Carrier | An air courier with door-to-door tracking. UPS is the only one we found that publishes a price list for Ghana. Get account quotes from UPS and DHL before opening |
| Price | By weight band, in dollars, below |
| Time | Show no number of days until the carrier confirms one in writing. UPS's Ghana guide gives none |
| Import duty and tax | The customer pays them to the carrier on arrival, and the checkout says so before payment. Paying them for the customer is possible later, with a carrier account |
| Heaviest parcel | 20 kg. Heavier orders get a quote from staff |

### Proposed prices in dollars

| Weight, packed | United Kingdom | United States and Canada |
|---|---|---|
| Up to 1 kg | 30 | 40 |
| Up to 2 kg | 45 | 55 |
| Up to 5 kg | 85 | 110 |
| Up to 10 kg | 145 | 200 |
| Up to 20 kg | 235 | 330 |

How we got them: UPS's [2026 guide for Ghana](https://assets.ups.com/adobe/assets/urn:aaid:aem:6965a46c-124b-45e5-8257-ae10180f78c5/original/as/tariff-guide-gh-gb-en.pdf), scheduled delivery table, in cedis before VAT, plus 30% for fuel, divided by GHS 12.00 to the dollar, plus 10% for packing and changes in the rate, rounded up to the next 5.

| UPS list price, GHS | 1 kg | 2 kg | 5 kg | 10 kg | 20 kg |
|---|---|---|---|---|---|
| United Kingdom (zone 202) | 232.50 | 347.50 | 685.50 | 1,197.00 | 1,945.50 |
| United States, Canada (zone 204) | 296.00 | 452.00 | 915.50 | 1,645.50 | 2,748.00 |

What is weak in these numbers:

- **The 30% for fuel is our assumption**, rounded from a [US figure of about 29%](https://ebblogistics.com/ups-fuel-surcharge/). UPS changes it often, and we found no figure for Ghana.
- The price list was read through a text extract, because this workspace couldn't download the file. Check the figures against the PDF before using them.
- Remote-area, oversize and busy-season fees are not included. Bulky, light goods may be charged by size.
- The rate is the [Bank of Ghana's for 21 December](https://www.pulse.com.gh/story/ghana-cedi-to-dollar-rate-bog-december-21-2026122108384320788). [Banks sold dollars at 12.10 to 12.47](https://3news.com/business/finance/dollar-rate-today-22-december-2026) the next day.

### Import rules that affect the shop

| Where | Rule | What it means here |
|---|---|---|
| United Kingdom | For goods worth £135 or less, [the seller must register for UK VAT and charge it at the sale](https://www.gov.uk/guidance/vat-and-overseas-goods-sold-directly-to-customers-in-the-uk). Above that, normal import VAT and customs rules apply | Until the seller is registered, sell to the UK only when the goods are worth more than £135 |
| United States | [No duty-free allowance for small parcels any more](https://zonos.com/us-tariff-updates). A further 10% or 12.5% applies to [60 economies](https://zonos.com/docs/guides/country-guides/united-states/section-301-forced-labor). Ghana isn't on that list; China is, and the duty follows where the goods were **made** | Tools made in China can carry high duty even when sent from Ghana. Warn before payment. Each product needs its country of manufacture and customs code |
| Canada | Not checked | Check before opening |
| European Union | Since 1 July 2026, [€3 duty for each kind of item in parcels up to €150](https://www.avalara.com/blog/en/europe/2025/11/eu-end-150-customs-duty-exemption-2026.html), payable by the seller's side, and VAT on everything | Leave for later |
| Nigeria, Togo, Côte d'Ivoire | Duty-free trade in West Africa is for [goods made in the region, with a certificate of origin](https://etls.ecowas.int/faqs/) | Imported goods sold on from Ghana probably don't qualify. Leave for later; road transport may suit better than air |

### Needed before the first country can open

1. The owner's decision on countries, carrier and prices.
2. A carrier account and a written quote. A small test parcel to each country.
3. Packed weight and size (P4). Without them no weight band can be chosen. A product without them must not be sold abroad.
4. The mark for goods that can't travel (P5, D3).
5. A dollar region and delivery choices in Medusa (M5), and a way to pay (M6).
6. A freight agent's or accountant's word on Ghana's export papers and on tax for exports. One [recent guide](https://accrastreetjournal.com/2026/11/01/how-to-send-a-parcel-from-ghana-abroad/) lists a Bank of Ghana export form and a customs declaration among them.

## D3. Goods that can't go abroad

A draft for the PIM's mark (P5). Air carriers treat most of these as dangerous goods. UPS and DHL take some of them only under a special agreement, and the post takes almost none. CETECH has no such agreement that we know of, so for now **"No" means don't sell abroad**.

| Category | Abroad? | Why |
|---|---|---|
| Paint, thinner, varnish, wood stain, solvents | **No** | Flammable liquid [1, 2]. Water-based paint may be allowed, with its safety data sheet |
| Glue, contact cement, resin, sealant, filler with hardener | **No**, unless its safety data sheet says "not dangerous" | Often flammable [1, 2] |
| Spray cans of any kind: paint, lubricant, foam, cleaner | **No** | Gas under pressure [3, 4] |
| Gas: cooking gas, butane, torches with gas, welding gas, refrigerant, filled cylinders | **No** | Gas [1, 3] |
| Fire extinguishers | **No** | Gas under pressure [2] |
| Fuel, engine oil additives, lighter fluid | **No** | Flammable liquid [3] |
| Acids, drain and oven cleaner, bleach, pool chemicals | **No** | Corrosive or oxidising [1, 3] |
| Pesticides, poisons, mercury | **No** | Toxic [2, 5] |
| Fertiliser | **No**, unless its safety data sheet says "not dangerous" | Can be oxidising [2] |
| Lithium batteries on their own, spare tool batteries, power banks | **No** | Not allowed on passenger aircraft; strict rules on cargo aircraft [6] |
| Car, inverter and solar batteries with acid | **No** | Corrosive [1, 5] |
| Fireworks, ammunition, nail-gun cartridges, power rivets | **No** | Explosive [1, 5] |
| Firearms, air guns and replicas | **No** | Refused by DHL [4] |
| Cordless tools, phones, laptops, lamps with a lithium battery inside or in the box | **Ask the carrier first** | Allowed within limits on number and charge; DHL needs approval first [4, 6] |
| Petrol generators, pumps, chain saws, mowers, outboard engines | **No** if ever filled with fuel. New and never filled: **ask the carrier first** | Fuel left in the tank [1, 2] |
| Fridges, freezers, air conditioners | **Ask the carrier first** | Refrigerant gas; also too heavy for the prices above [1, 2] |
| Strong magnets, magnetic lifters, large loudspeakers | **Ask the carrier first** | Can disturb aircraft instruments [1, 2] |
| Tool boxes and repair kits sold filled | **Check each part** | May hold glue, gas or batteries [1, 2] |
| Perfume, nail polish and remover, hair spray | **No** | Flammable [3, 4] |
| Medicines, food, plants, seeds | **No** | Permits, or refused by UPS [7] |
| Alcohol and tobacco | **No** | Refused by UPS without a contract [7] |
| Gold, silver, loose gems, cash, art and antiques | **No** | Refused by UPS or DHL [4, 7] |
| Watches and jewellery over 500 dollars | **No** | UPS needs a contract [7] |
| Knives and bladed tools to the UK | **Ask the carrier first** | An adult must sign for them [7] |
| Copies of branded goods | **Never, anywhere** | Illegal [4] |

**The PIM team's answer, 24 December** ([issue 98](https://github.com/WB-DevWorld/cetech_pim/issues/98)): it will add one choice, "Can it be sent abroad?", after the opening. Empty means not sold abroad. At Medusa it is planned as `metadata.cetech_handling.sent_abroad` with `"yes"`, `"ask_first"`, `"no"` or `null`, and a product takes the value of its strictest pack. Which product families fall under each row is still to come.

Three rules we suggested for the PIM:

1. Three values: **can travel**, **ask first**, **can't travel**. A product with no value is not sold abroad.
2. Set it by category, then correct single products. When a safety data sheet exists, it decides.
3. The receiving country may ban more. Check each country when it opens.

**Sources**

1. [Hidden dangerous goods, Civil Aviation Authority of Singapore](https://www.caas.gov.sg/docs/default-source/docs---srg/fs/dg/annex---hidden-dangerous-goods-11223.pdf)
2. [Common items that may be hazardous, UPS](https://www.ups.com/fr/en/support/shipping-support/shipping-special-care-regulated-items/hazardous-materials-guide/common-hazardous-items)
3. [Dangerous goods in the post, Universal Postal Union](https://www.upu.int/en/Universal-Postal-Union/Outreach-Campaigns/Dangerous-Goods)
4. [What can I ship, DHL Express](https://www.dhl.com/gb-en/home/express/help-and-support/frequently-asked-questions/getting-started/what-can-i-ship.html)
5. [Dangerous goods in international mail, US Postal Service](https://pe.usps.com/text/Pub52/pub52c6_004.htm)
6. [Lithium battery guidance, IATA](https://www.iata.org/contentassets/05e6d8742b0047259bf3a700bc9d42b9/lithium-battery-guidance-document.pdf)
7. [Prohibited and restricted items, UPS](https://www.ups.com/gb/en/support/shipping-support/shipping-special-care-regulated-items/prohibited-items)

The UPS and DHL pages are their UK and French ones. The carrier's office in Ghana has the last word. The rows are our reading of these pages, applied to the kinds of goods CETECH sells; no carrier has checked them.

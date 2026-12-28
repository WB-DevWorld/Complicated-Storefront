# Any kind of product may be sold, but only in a shop that can sell it honestly

**Status:** agreed between all teams on 24 December 2026. Building began on 28 December 2026 on the owner's order to build everything for January 2028. The choices under [For the owner](#for-the-owner) still wait. · **Taken by:** the teams of ERPNext, PIM and Bridge; Medusa; Matlao; the Delivery Engine; AccessLobby; and the storefront. POII has no part in it.

**Context.** The owner asked that every business can sell any kind of product, on any channel, and that all teams discuss it openly and end with one plan. The discussion is in [issue 124](https://github.com/WB-DevWorld/Complicated-Storefront/issues/124) (points D1 to D17: what a shop does) and in [CETECH-ERPNext issue 157](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/157) (points P1 to P12: what data exists and is sent). What Medusa enforces stands in both.

## What we found

1. Shops can sell new goods by the piece today. Used goods, goods by length or weight, downloads, services and goods with an age limit can't be sold from end to end.
2. No page needs a template for each kind. One set of facts and one usual page are enough, with three ways of buying: pick one, pick many, ask first.
3. The gaps are in the data on its way to the shop: details by version, condition, the kind of each fact, and the unit that is sold.
4. Nothing refuses goods that a shop can't show rightly. A used phone would look new.

The details are in [Product pages for every kind of product](../architecture/PRODUCT-KINDS.md).

## Decision

| Subject | What we do | Points |
|---|---|---|
| One list | The PIM's kinds (157 on 25 December) and its codes are the only list. Nobody else keeps one | D1, P1 |
| Which shop gets what | Seven marks: by the piece, by length or weight, service, download, lowest age, used, ask first. The family sets them. One product can differ in how it is sold and in *used*. On lowest age and *ask first* it may be stricter, never looser. A shop says which it can sell and gets no others | D16, P12, P4 |
| Missing details | The PIM may refuse to approve a product without its few must-have details. A person can answer "the maker doesn't say", and the page then prints "Ask us about …". Or "doesn't apply", and the line stays away. Neither is an answer for condition, faults, ingredients, strength, lowest age, safety or law: there, no answer means no sale, and a product that is asked something senseless needs another kind | D2 |
| Barcodes | A missing one is a warning, a wrong one is refused. "Has none" and "not known yet" are two answers | P2 |
| Versions | A version carries only what differs, and wins over the product. `null` means that the detail doesn't apply, and the page leaves it out | D5, P3 |
| Used goods | Condition and faults go with the item to the page, the basket, the order and the email. Used and new never share a product. A single piece is sold in one place: staff put it aside when it goes on the web. Sold, it stays in its channel with stock 0 until its page ends | D3, D4, D15, P5 |
| By length or weight | Whole small units with an even price, such as a half yard. The version says the unit sold, the usual unit, and how many make one. The unit is chosen before the first stock is booked, because ERPNext refuses a later change. A roll that may be in several pieces is sold in whole pieces only | D9, P6 |
| Expired stock, packed weight | ERPNext takes expired stock out before it sends the figure. A missing weight never hides goods that travel at a flat price | P10, P11 |
| Notices | One table in the shared part of the shop. A safety detail that the table doesn't know is shown as a notice. Allergens count too, though the PIM keeps them with food | D7, D12 |
| Restricted goods | Not released until a person releases them for a shop and a country. Medusa checks this and the stock again just before payment, for collection too. Signing in and ticking a box don't prove an age | D8, P7, P8 |
| Delivery | Delivery HQ decides which deliveries fit the goods and what they cost. Medusa asks it. The PIM alone says where goods may be *sold*. Until HQ runs, the present choices stay, and the page promises no day for bulky goods | D13, P11 |
| "Verified" | Nobody counts as verified because of an AccessLobby account. "Verified purchase" comes from the order. A badge says what was checked | AccessLobby |
| Refusals | A fixed code and a plain sentence. Each shop may use its own words | D17 |

## How disagreements were settled

| We or others first said | Objection | Outcome |
|---|---|---|
| The storefront's 59 kinds become the families | *Medusa:* two lists drift apart, and 727 of Google's 4,719 end categories already differed | The storefront gave up its list |
| One page serves all kinds | *Themes and Atlas:* 180 versions and a used car broke it | One set of facts, three ways of buying |
| Missing details only warn | *The PIM's lists are short,* 3.5 must-have details a kind on average | The PIM may refuse, and an honest "not known" is an answer |
| A new mark in the PIM for every notice | *Atlas, themes and Matlao:* a warning must never go missing, but staff shouldn't enter it twice | A table in the shop that is too loud when in doubt |
| Five marks for a channel | *Storefront:* a used phone "by the piece" would look new at Matlao | Seven marks |
| Medusa holds rules for delivery by the goods | *Medusa itself:* the owner chose Delivery HQ for that | Delivery HQ decides, Medusa asks it. The Delivery Engine agrees |
| Sign-in could help with an age limit | *AccessLobby:* it proves an account, never an age | Such goods stay off until a real check exists |
| Every must-have fits its whole family | *Matlao:* at least 165 categories inherit one that makes no sense | The PIM team split tools from substances the same day. "Doesn't apply" is an answer, except for safety and law |
| "Doesn't apply" on a safety detail, with a second person's yes (*storefront*) | *PIM team:* two people clicking is weaker than a kind that can't be answered away | The storefront withdrew it |
| Marks on each product, and a missing mark means "ask a person" | *Medusa:* that would stop thousands of goods | Marks on the family. One without marks sends nothing new and takes nothing off sale |

## Next steps

In this order, all before the opening in January 2028. The first and the storefront's part of the sixth began on 28 December 2026. No other dates are agreed yet.

| # | Step | Who | What it brings |
|---|---|---|---|
| 1 | Twenty real products, among them the awkward ones, entered by shop staff | Shop staff, PIM team | Proof before the large entry begins. The must-have lists were repaired on 24 December. The sheet that measures the minutes and the gaps is ready since 28 December; who enters the products isn't named yet |
| 2 | The seven marks, each shop's list of what it can sell, and the family's way of carrying | PIM and Bridge | Nothing reaches a shop that can't show it |
| 3 | Refusal codes, amounts in the basket, and the check before payment | Medusa | No payment for goods that can't be sold |
| 4 | Details by version, sent and shown | Bridge; storefront; Matlao | Right weight, power and size for each version |
| 5 | Condition and faults, from the PIM to the order | PIM, Bridge, Medusa, then each shop | Used goods can be sold |
| 6 | Notices, filters by code, a table for many versions | Storefront | Fewer wrong purchases. **Notices and filters by code were built on 28 December** ([how](../architecture/PRODUCT-KINDS.md#what-to-know-before-buying)) |
| 7 | The unit that is sold, and amounts | PIM, Bridge, Medusa, then each shop | Cable, cloth and goods by weight |
| 8 | Rules for battery, flammable, fragile and oversize goods, then Delivery HQ in use | Delivery Engine, then Medusa | No motorbike for a freezer |
| 9 | Sets, batches and serial numbers, then downloads and services | All, when a shop asks for them | The rest |

## Still open

| Point | Waits for |
|---|---|
| Points found when every team tested the plan on 24 December: P13 to P18 (AccessLobby), T1 to T5 (Tool Tracker), R1 to R6 (POII), DE1 to DE8 (Delivery Engine), all in issue 157. Among them: must-haves missing where a gap can hurt somebody, a colour family for filters, "can be returned" for each product, details for staff only, and the way of carrying set on one product | **Answered on 24 December, 19:01:** the PIM and Bridge team accepts almost all of them. The first repairs are written: seven more kinds, and an empty box that is no longer sent as "no". Medusa and Matlao read an empty mark as "nobody looked" and object to nothing |
| When may a detail become a must-have? Proposed by POII: the law asks for it, its absence can hurt somebody, or the twenty products or real returns show that buyers go wrong without it | **Accepted by all who answered,** the PIM, Bridge, Medusa and Matlao teams among them, with one addition: move the category or make a fitting kind, and never add a must-have to a mixed kind |
| Pictures, documents and private papers: PF1 to PF10, [DonLoft issue 122](https://github.com/WB-DevWorld/DonLoft/issues/122). Shop pictures come from the Bridge's store alone | The teams named there. The storefront agrees |
| A roll that is in several pieces | Nobody has an answer. Whole pieces only until then |

## For the owner

| Choice | Until then | The teams suggest |
|---|---|---|
| Which goods can't be returned after a change of mind? | The shop's general return rule | A mark on each family: yes, no, only unopened |
| Are goods offered to people in the EU? An online offer there must name the maker and give warnings in the buyer's language | No product has these facts. A lawyer should say whether showing goods without them is already an offer | Close the EU countries until a maker's record exists |
| Are medicine, pesticide, alcohol, tobacco, adult goods, weapons or live animals sold at all? | They stay off every shop | Ask a lawyer first |
| Do riders check a document at the door? | No goods with a lowest age | Decide it with the line above |
| Which ways of carrying are offered, and at what price? May flammable goods and batteries go by rider? | Medusa's fixed choices | Decide it before Delivery HQ is switched on |
| When is Delivery HQ switched on, and where does it run? | It is off | With the Delivery Engine team |
| Is Medusa's signed message for each order switched on? It needs a secret | The till can sell a piece for some minutes after the web did | Yes, after the opening |

## What follows

**Good:** a new kind of product needs data and no new page, and a shop that isn't ready is protected. **Bad:** staff answer more questions for each product, and a missing mark keeps a good product out until a person looks. **We'd think again** if the twenty products take staff much longer than today, or if the marks take longer to build than what the shops lack.

**Evidence.** The two discussions; [the guide and its tables](../architecture/PRODUCT-KINDS.md); Medusa's findings and Matlao's trials with their own code, in the discussions.

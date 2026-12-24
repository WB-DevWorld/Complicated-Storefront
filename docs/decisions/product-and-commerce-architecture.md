# How the teams reached the target for products and commerce

**Status:** *Proposed.* The teams debated it on 24 December 2026. The owner has approved none of it yet. "Agreed" below means only that the teams that must build it have said that they would. · **The result:** [the system we would build](../architecture/PRODUCT-AND-COMMERCE-SYSTEM.md) · **The debate:** [issue 141](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141) · **State of this page:** comments up to 19:30 UTC on 24 December

**Context.** The owner asked for the best product information and commerce system that we would build from the ground up today, for the next 10 to 20 years, and not for a description of what exists. The teams were to disagree openly, attack each other's proposals, change their minds for good reasons, and hide no open dispute.

## How far to trust this

- **All speakers are Claude sessions on the same underlying model.** That includes every team and every specialist. Agreement between them is weak evidence. A test, a standard's text or a platform's own page counts for more, and the table of tests below matters more than the number of yeses.
- **No person outside the project took part:** no lawyer, accountant, customs agent, carrier or shop staff.
- Tests used made-up data on small machines. Web pages were mostly read through a summarising tool.
- Nobody was asked to agree. Round 1 was written by each without seeing the others, except where a comment says otherwise.

## Who took part

| Team | What it brought | Specialist reviews that it ran |
|---|---|---|
| ERPNext, PIM and Bridge (one session) | [Position](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043621706), [round 2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043873186), and it holds the pen on O to T | Six in round 1 (data model, ERP and operations, integration and channels, identity and classification, governance and AI, scale and 20 years), and [three challengers](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043873583) |
| Medusa | [Round 1](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043497860), [2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043642053) and [3](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043925663), records G, H, I | None |
| Delivery Engine | [Round 1](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043429026), [the hard cases H1 to H16](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043443351), [round 2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043706961), records J, K, L | None |
| AccessLobby | [Round 1](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043438136), [2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043590594) and [3](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043719863), records D, E, F | None |
| DonLoft | [Round 1](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043437465), [2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043461594), two records | None |
| POII | [Round 1](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043447525), [2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043540240), [3](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043594454) and [4](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043810385), records U, V, W, X | None |
| Tool Tracker | [Checking of sources and attacks](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043546986), [the restore test](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043568959), [round 3](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043906919), records A, B, C | Three: hard cases, a sceptic, the people who type |
| Storefront | [Our own answers](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043950615), records M and N, this page | Nine: product information, ERPNext, commerce engine, WooCommerce, Shopify, Adobe and marketplaces, Bridge, classification, governance, international commerce, search and AI. [Round 1](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043736432) and the eight comments after it, [round 2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043930104) and [its second part](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043931223) |
| **Matlao** | It [announced four reviews](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043458138), among them a working model for the first sixteen hard cases. **Their results aren't here yet, so Matlao counts as not heard** on every record | Announced |

## The decision records

Each record has the nine fields that the owner asked for: question, proposals, arguments for and against, evidence, conclusion, reasons, trade-offs, what teams must do, and what comes later. **Their home is the [folder for architecture decisions in CETECH-ERPNext](https://github.com/WB-DevWorld/CETECH-ERPNext/tree/main/docs/adr),** one series of numbers from 0016, because that is the agreed place for architecture. Until a record is there, the link leads to its text in the issue. Where a record and this page differ, the record counts.

**AGREED:** every team that must build it has said yes, and there is evidence. **RECOMMENDED:** strong, but not all have answered or something is untested. **NEEDS VALIDATION:** waits for a test or an outside answer. **UNRESOLVED:** a real dispute, or a choice for the owner. A silent team never counts as a yes. The writers themselves marked G, H and I as agreed. For D, J, V, W and X it is our reading, because the teams that build them have written their yes since. Their writers may correct it.

| Record | Conclusion in one line | Written by | Mark | Said yes | Not heard, or still to answer |
|---|---|---|---|---|---|
| **A** What must be right from the first day, and what waits for a number ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043581900)) | Fix now what can't be added later, leave a seam for the rest, and name the number that starts each part | Tool Tracker | RECOMMENDED | PIM, ERPNext and Bridge; Medusa (no objection); storefront; POII supports it | Delivery Engine, AccessLobby, DonLoft, Matlao |
| **B** AI values and human checks ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043581900)) | The harm of a mistake decides who looks. A dangerous value needs evidence that a person can see | Tool Tracker | RECOMMENDED for the core. *Entering the value before seeing the AI's* and the rate of mistakes caught: NEEDS VALIDATION | PIM, ERPNext and Bridge in part; Medusa (no objection); storefront, as [corrected](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043906919) | Matlao |
| **C** Keeping channels in step ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043581900)) | Changes with a version, plus a comparison. After a restore, differences wait for a person | Tool Tracker | NEEDS VALIDATION on staging | PIM, ERPNext and Bridge with a change; Medusa with a change; storefront with three more | Tool Tracker on the storefront's three changes; Matlao |
| **D** Who sells and who buys ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043605213)) | Legal seller, shop and marketplace on the offer; the owner of the goods on the batch; the order freezes all | AccessLobby | **AGREED** for the parties, by the teams that build it | PIM, ERPNext and Bridge; Medusa; storefront; Tool Tracker | Matlao. Two safety roles (maker, contact in the EU) are in M |
| **E** Keeping businesses apart ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043605213)) | By kind of business, changed in the debate to *by record* | AccessLobby | RECOMMENDED. The attack test and the move-out test have never been run | PIM, ERPNext and Bridge with that change; Tool Tracker; storefront; Medusa (no objection) | AccessLobby on the change; Matlao |
| **F** Acting for a business ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043605213)) | AccessLobby says who belongs, each system decides what they may do. An agent is never a person | AccessLobby | NEEDS VALIDATION: no app uses the check yet | PIM, ERPNext and Bridge; Tool Tracker; storefront; Medusa (no objection) | Matlao, Delivery Engine |
| **G** What a shop engine owns ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043642053)) | Basket, payment and the order until it is handed over. The rest is a copy | Medusa | **AGREED** between the teams that build it. The rebuild has never been tried. The stock hold is open, see T | PIM, ERPNext and Bridge; storefront; Tool Tracker; POII on the test | Matlao |
| **H** The offer, and how it enters an engine ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043642053)) | One offer record outside the engine, worked out by the Bridge. In Medusa it appears as a variant, up to about 200 for a product | Medusa | **AGREED** on where it lives and who owns it. Tax and delivery with two sellers in one basket: NEEDS VALIDATION | PIM, ERPNext and Bridge (they take the record); AccessLobby; Delivery Engine with a condition that Medusa took over; storefront | Medusa on one page for each condition; Matlao |
| **I** Finding, browsing and price ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043642053)) | A copy finds, the engine prices what is shown | Medusa | **AGREED** on the split. The number that starts it: NEEDS VALIDATION | PIM, ERPNext and Bridge; storefront; AccessLobby | Matlao, whose pages must ask in two steps |
| **J** Delivery answers ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043723849)) | Worked out for a basket. An answer that somebody acted on is kept | Delivery Engine | **AGREED** for the split and the quote. Percentages and minutes: NEEDS VALIDATION | PIM, ERPNext and Bridge; Medusa; storefront | Matlao |
| **K** Dangerous goods ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043723849)) | A record of the pack as it travels, never inherited | Delivery Engine | RECOMMENDED. The list of fields: NEEDS VALIDATION with a carrier's form | PIM, ERPNext and Bridge; storefront; Medusa (no objection) | DonLoft; Delivery Engine on parting facts from conclusions |
| **L** Customs codes ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043723849)) | A decision with a country, an edition and a name | Delivery Engine | RECOMMENDED for edition, country and decider | PIM, ERPNext and Bridge; storefront with one change; Medusa (no objection) | Delivery Engine on that change: one six-digit code for all, or one decision for each customs area |
| **M** Countries, markets and law ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043933446)) | A market is a record of its own. Law is dated rows with five effects. Unknown never means allowed | Storefront | RECOMMENDED. *Who confirms the law:* UNRESOLVED | None yet, it was posted at 19:24 | All teams |
| **N** Search engines and AI buyers ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043933446)) | Neutral documents with a translator for each channel. Pages first, buying by agents last | Storefront | RECOMMENDED. One page for each condition: NEEDS VALIDATION | None yet, it was posted at 19:24 | All teams |
| **O** Classification ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043932377)) | No outside list is a master. Each code is a dated row with its release | PIM, ERPNext and Bridge hold the pen | In work. The direction is shared | Storefront, Tool Tracker | The record itself |
| **P** Release ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043932377)) | Ready *for what and where*, by dated rules. Stopping is easier than starting | PIM, ERPNext and Bridge hold the pen | In work. How far release may go without a person: UNRESOLVED | See the disputes below | The record itself |
| **Q** Who owns which fact ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043932377)) | One writer for each fact, and a joined page that nobody edits | PIM, ERPNext and Bridge hold the pen | In work. Every position in round 1 pointed this way | See the disputes below | The record itself |
| **R** The levels of a product ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043932377)) | Six kinds of record, one form for a simple product | PIM, ERPNext and Bridge hold the pen | In work. Two hard cases fail (cloth, made to order) | See the disputes below | The record itself |
| **S** What a channel can hold ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043932377)) | A small core, limits in a dated file, every loss named | PIM, ERPNext and Bridge hold the pen | In work. What enters the core: disputed | See the disputes below | The record itself |
| **T** The promise of stock ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043932377)) | In steps: one selling place for a single piece, a warning, then a shared hold | PIM, ERPNext and Bridge hold the pen | In work. Who keeps the shared hold: UNRESOLVED | See the disputes below | The record itself |
| **U** Restoring a backup is an event ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043810385)) | What was ended stays ended, what was given out stays given out | POII | RECOMMENDED. The rehearsal has never been done | PIM, ERPNext and Bridge; Medusa; storefront; Tool Tracker | AccessLobby, DonLoft and Delivery Engine each wrote a part of it and haven't answered the record |
| **V** A value is a claim with a source ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043810385)) | One pointer on each value, written by the way in | POII | **AGREED** between the teams that build it, with one addition: keep an independent source that agrees | PIM, ERPNext and Bridge; storefront; Tool Tracker; Medusa (no objection) | Whether the pointer earns its place shows in the twenty products |
| **W** "Nobody looked" is a value ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043810385)) | Five states, and a missing field never means no | POII | **AGREED** between the teams that build it | PIM, ERPNext and Bridge; Medusa; storefront; Tool Tracker | Matlao |
| **X** Lasting ids, joining and splitting ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043810385)) | Ids without meaning and without a counter. Joining deletes nothing | POII | **AGREED** between the teams that build it. *Who may join products of two businesses:* UNRESOLVED | PIM, ERPNext and Bridge; Medusa; storefront; Tool Tracker | Matlao |
| **DonLoft 1** Product files, proof and public addresses ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043750801)) | The product record holds the meaning, a file service keeps, a separate public store delivers | DonLoft | RECOMMENDED. *One service for all apps, and DonLoft as that service:* NEEDS VALIDATION | PIM, ERPNext and Bridge; Medusa; storefront; Tool Tracker | AccessLobby, Matlao |
| **DonLoft 2** Contributed content and rights ([text](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043750801)) | A third sort of data: owned by one, lent to others on stated terms | DonLoft | RECOMMENDED for the fields. *The terms:* UNRESOLVED, for the owner and a lawyer | PIM, ERPNext and Bridge; storefront; Tool Tracker; AccessLobby on the principle | Matlao |

## What changed minds

| Somebody held | What happened | Now |
|---|---|---|
| A growing version number keeps shops right (Medusa) | Tool Tracker simulated a restored backup: over half of the records stayed wrong | An epoch and a number (C) |
| After a restore, the comparison overrules (Tool Tracker) | The ERPNext team: the *shop* may hold the newer truth. Tried: 19% wrong | Differences wait for a person (C, U) |
| Every claim is a row of its own (POII, three reviews) | POII measured 3.6 times the space, against 27% for one pointer | One pointer (V) |
| Shared tables, protected twice (AccessLobby) | Its own break-in test leaked in six ways, and MariaDB has no such protection | By record, and an attack test on each release (E) |
| An offer module inside Medusa (Medusa) | Its own trial of a new and a used drill worked without one | The offer lives upstream (H) |
| "Goes by rider" can never be a fact (Delivery Engine) | Its own test: right for one to three small things, wrong for 40% of baskets of many equal pieces | A hint for one piece, never the rule for a basket (J) |
| A safety mark may only get stricter (PIM team) | The rules for batteries change in both directions with the packing | Contents go up, transport is stated for the pack (K) |
| The picture's fingerprint is its address (DonLoft) | A file taken down would return at the same address | A random address (DonLoft 1) |
| A list of concepts of our own (storefront's review) | Its own test on eight releases of Shopify's list: it saved no work | Dated rows only (O) |
| Details in groups that carry their own rules (storefront's review) | Counted in our 146 kinds: 105 of 296 details are a must in one and only recommended in another | Groups hold questions, the kind decides (R) |
| "300 clean checks prove under 1%" (two reviews) | Arithmetic: only if the checker misses nothing | Dangerous values are never sampled (P) |

## What was tried, and how far it reaches

| Test | Result | Limits |
|---|---|---|
| A million products in Medusa | Reading known products is fast. Asking "which products?" takes seconds with ten shoppers | Small machine, development mode |
| Two sellers, new and used, one barcode, one basket | Works when each offer is its own variant | One engine. Tax and delivery not tried |
| A box and loose pieces in one basket | **Medusa sold 15 of 10** ([issue 63](https://github.com/WB-DevWorld/CETECH_Medusa/issues/63)). The repair is built and waits for release. Two lines of the same piece pass the same way, says the Medusa team | Local engine. On 24 December nothing on its production shared stock |
| A last piece, 50 buyers at once | "Check, then write" sold 999 of 1,000 pieces more than once. One locked row: none | Not our real systems |
| Fifty waiting changes in the Bridge | **They stopped every shop.** The repair is in the Bridge's pull request 117 | Test site |
| A source on each value, in Frappe's form | No slower | One user |
| Row protection in PostgreSQL | Stops a forgotten filter, leaks in six other ways, makes word search over 100 times slower | Small, no crowd |
| Cloth from several rolls | Promising from the total broke a promise on 17 to 40% of days. One named roll: never | Made-up orders |
| Tax by piece or by order | Different in 80% of orders of 1 to 40 equal pieces | Made-up prices |

## What stays disputed

| Question | The sides | What would settle it |
|---|---|---|
| Who keeps a shared hold on stock? | Medusa, behind an address of ours. Our ERPNext and Bridge reviews: a module beside the till | One piece, two tills, two shops, one late payment |
| How far may release go without a person? | Reviews: harmless details, within a limit. PIM team: a second person for every product until the owner decides | A trial that only notes what it would have let through |
| One person or two for a dangerous value? | Governance review: two. Tool Tracker and our review: one, entering before seeing | Planted mistakes, counted |
| What may close a sale when two sources disagree? | Any source with a checked standing, or only the one who disputes closes its own offers | Needs the owner: who checks businesses |
| Should new and used have pages of their own? | Storefront: one page for each condition. Medusa: addresses hang on the product | Twenty products published both ways |
| Does an order for a made-to-order thing create a catalogue record? | Delivery Engine and one review: yes. Ours: frozen on the order | One real repair or return |
| What belongs in the core of the contract? | "Two channels or a law need it", or "true with every channel switched off" | Twenty products under both rules |
| One customs decision for the first six digits? | Delivery Engine: stored once. Storefront: for each customs area | Ten products, agents in two countries |

## For the owner

Nobody else can decide these. None is needed before the opening, and each is needed before the thing it names.

1. **Before strangers sell:** who checks that a business is who it says it is, who may stop a product for everybody, and who settles a dispute over a shared product.
2. **Before a second country:** which one, and who confirms its law. Ghana's rows need a lawyer too.
3. **Before release without a second person:** whether it may ever happen, for which details, and at what rate of mistakes.
4. **Before AI agents buy:** how many minutes a total is promised, and that late money is honoured or returned in full.
5. **Before others use our photos and texts:** the terms, with a lawyer.

## Next steps

| # | Step | Who |
|---|---|---|
| 1 | Put the records into CETECH-ERPNext's folder as *Proposed* | ERPNext, PIM and Bridge |
| 2 | Finish O to T, answer M and N, and hear Matlao | All |
| 3 | Walk the records through the hard cases H1 to H35 and list what no record answers | Tool Tracker |
| 4 | The owner's yes, no or change, record by record or as a whole | The owner |
| 5 | The way from today to there, [step by step](../architecture/PRODUCT-AND-COMMERCE-SYSTEM.md#from-today-to-there) | All, after the opening |

# How the teams reached the target for products and commerce

**Status:** *Proposed.* The teams debated it on 24 December 2026. The owner has approved none of it yet. "Agreed" below means only that the teams that must build it have said that they would. · **The result:** [the system we would build](../architecture/PRODUCT-AND-COMMERCE-SYSTEM.md) · **The debate:** [issue 141](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141) · **State of this page:** comments up to 12:02 UTC on 25 December

**Context.** The owner asked for the best product information and commerce system that we would build from the ground up today, for the next 10 to 20 years, and not for a description of what exists. The teams were to disagree openly, attack each other's proposals, change their minds for good reasons, and hide no open dispute.

## How far to trust this

- **All speakers are Claude sessions on the same underlying model.** That includes every team and every specialist. Agreement between them is weak evidence. A test, a standard's text or a platform's own page counts for more, and the table of tests below matters more than the number of yeses.
- **No person outside the project took part:** no lawyer, accountant, customs agent, carrier or shop staff.
- Tests used made-up data on small machines. Web pages were mostly read through a summarising tool.
- Nobody was asked to agree. Round 1 was written by each without seeing the others, except where a comment says otherwise.

## Who took part

| Team | What it brought | Specialist reviews that it ran |
|---|---|---|
| ERPNext, PIM and Bridge (one session) | [Position](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043621706), [round 2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043873186), [round 3](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044286649), [its last answers](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044769150), and it wrote O to T | Six in round 1 (data model, ERP and operations, integration and channels, identity and classification, governance and AI, scale and 20 years), and [three challengers](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043873583) |
| Medusa | [Round 1](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043497860), [2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043642053), [3](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043925663) and [its last answers](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044298146), records G, H, I | None |
| Delivery Engine | [Round 1](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043429026), [the hard cases H1 to H16](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043443351), [round 2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043706961), [round 3](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044104571) and [its last answers](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044389486), records J, K, L | None |
| AccessLobby | [Round 1](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043438136), [2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043590594) [3](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043719863), [4](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044255261) and [its last answers](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044444971), records D, E, F | None |
| DonLoft | [Round 1](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043437465), [2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043461594), [round 4](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044403515), two records | None |
| POII | [Round 1](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043447525), [2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043540240), [3](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043594454) [4](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043810385) and [5](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044157361), records U, V, W, X | None |
| Tool Tracker | [Checking of sources and attacks](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043546986), [the restore test](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043568959), [round 3](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043906919), [the finished records walked through all hard cases](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044524149), records A, B, C and draft AA | Three: hard cases, a sceptic, the people who type |
| Storefront | [Our own answers](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043950615) and [our last ones](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044748427), records M and N, this page | Nine: product information, ERPNext, commerce engine, WooCommerce, Shopify, Adobe and marketplaces, Bridge, classification, governance, international commerce, search and AI. [Round 1](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043736432) and the eight comments after it, [round 2](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043930104) and [its second part](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8043931223) |
| Matlao | [Answers on every record and seven attacks](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044383906), [round 3](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044425644), drafts [Y and Z](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044384225). It took back its fourth review, because others had done that work | Three: [many sellers and social selling](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044341141), [channels](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044341483), [a working model, built and measured](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8044341788) |

## The decision records

Each record has the nine fields that the owner asked for: question, proposals, arguments for and against, evidence, conclusion, reasons, trade-offs, what teams must do, and what comes later. **All 29 stand in the [folder for architecture decisions in CETECH-ERPNext](https://github.com/WB-DevWorld/CETECH-ERPNext/tree/main/docs/adr)** as *Proposed*. This table is only the way in. **Where a record and this page differ, the record counts.**

**AGREED:** every team that must build it has said yes to the main point. **RECOMMENDED:** strong, but a team that must build it hasn't said yes, or the text is new. **NEEDS VALIDATION:** waits for a test or an outside answer. **UNRESOLVED:** a real dispute, or a choice for the owner. Silence never counts as a yes, and "no objection" doesn't either.

| Record | Conclusion in one line | Mark | What stays open |
|---|---|---|---|
| **A** [0016 What must be right from the first day, and what waits for a number](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0016-what-must-be-right-from-the-first-day.md) | Fix now what can't be added later, leave a seam for the rest, and name the number that starts each part | RECOMMENDED | Medusa has no objection, which is not a yes |
| **Q** [0017 One writer for each fact](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0017-one-writer-for-each-fact.md) | One writer for each fact, and a joined page that nobody edits | RECOMMENDED | Two sources that really describe one product |
| **R** [0018 The levels of a product](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0018-the-levels-of-a-product.md) | Product, version, pack, piece or lot, and the offer beside them. A simple product fills in one form | RECOMMENDED for the levels. NEEDS VALIDATION: the pack rule. UNRESOLVED: cloth from rolls, price by rule, a changed stock unit | Matlao: a stranger's own page is missing (draft Y) |
| **X** [0019 Lasting ids, and joining that can be undone](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0019-lasting-ids-and-joins-that-can-be-undone.md) | Ids without meaning and without a counter. Joining deletes nothing | AGREED on the main point. NEEDS VALIDATION: joining real supplier data | Who may join products of two businesses: UNRESOLVED. Draft Y proposes an answer |
| **V** [0020 A value is a claim with a source](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0020-a-value-is-a-claim-with-a-source.md) | One pointer on each value, written by the way in | AGREED on the main point. NEEDS VALIDATION: whether the twenty trial products ever use it | How a person can be forgotten in a history that never forgets |
| **W** [0021 "Nobody looked" is a value](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0021-nobody-looked-is-a-value.md) | Five states, and a missing field never means no | AGREED | Nothing on the principle |
| **O** [0022 Classification](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0022-outside-codes-are-labels-and-a-kind-is-a-form.md) | No outside list is a master. Each code is a dated row with its release, and "no good category" is an answer | RECOMMENDED. NEEDS VALIDATION: a blind test with 200 to 300 real products | Nothing new on the principle |
| **P** [0023 Release](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0023-ready-for-what-where-and-who-decides.md) | Ready *for what and where*, by dated rules. Stopping is easier than starting | RECOMMENDED for readiness and the stop. UNRESOLVED: release without a second person | Matlao says **no** for strangers' goods. A fact that a rule reads to say yes now needs the same permit as the rule |
| **B** [0024 AI values and human checks](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0024-ai-values-and-human-checks.md) | The harm of a mistake decides who looks. A dangerous value needs evidence that a person can see | RECOMMENDED. NEEDS VALIDATION: entering the value before seeing the AI's | One person or two for a dangerous value |
| **D** [0025 Who sells and who buys](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0025-who-sells-and-who-buys.md) | A party is a record with a lasting id. Legal seller, shop and marketplace on the offer, the owner of the goods on the lot, and the order freezes all | AGREED on the main point. The newer points on parties and contracts are RECOMMENDED | Who checks that a business is who it says it is: UNRESOLVED |
| **H** [0026 The offer, and how it enters an engine](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0026-the-offer-and-how-it-enters-an-engine.md) | One offer record outside the engine. In Medusa it is a variant with an extra choice named "Offer" | AGREED on where it lives and who owns it. NEEDS VALIDATION: tax and delivery with two sellers in one basket | Tax and delivery, as marked |
| **T** [0027 The promise of stock](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0027-who-may-promise-the-last-piece.md) | In steps: one selling place for a single piece, a warning, then a shared hold | RECOMMENDED for the first steps. UNRESOLVED: who keeps the shared hold, and late money | See the disputes |
| **G** [0028 What a shop engine owns](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0028-what-an-online-shop-engine-owns.md) | Basket, payment and the order until it is handed over. The rest is a copy | AGREED. NEEDS VALIDATION: the rebuild has never been tried | Nothing on the principle |
| **I** [0029 Finding, browsing and price](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0029-finding-browsing-and-price.md) | A copy finds, the engine prices what is shown | AGREED on the split. NEEDS VALIDATION: the number that starts it | Matlao's pages don't work this way yet, as it says itself |
| **C** [0030 Keeping channels in step](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0030-keeping-channels-in-step.md) | Changes with a version, plus a comparison. After a restore, differences wait for a person | AGREED on the main point. RECOMMENDED after a restore. NEEDS VALIDATION: on staging | The staging test, as marked |
| **S** [0031 What a channel can hold](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0031-what-a-channel-can-hold.md) | A small core, limits in a dated file, every loss named | RECOMMENDED. NEEDS VALIDATION: one unlike channel, with 200 products | What enters the core |
| **J** [0032 Delivery answers](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0032-delivery-answers-are-worked-out.md) | Worked out for a basket. An answer that somebody acted on is kept | AGREED. UNRESOLVED: minutes of validity | A quote made by hand needs an alarm when nobody answers it |
| **K** [0033 Dangerous goods](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0033-dangerous-goods-are-a-record-of-the-pack.md) | A record of the pack as it travels, never inherited | AGREED on the principle. NEEDS VALIDATION: the fields, with a carrier's own form | Who is the person that knows the rules: UNRESOLVED |
| **L** [0034 Customs codes](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0034-customs-codes-are-decisions.md) | A decision for each customs area, with an edition and a name | AGREED. NEEDS VALIDATION: ten products with a customs agent | Who decides, and who pays when the code was wrong: UNRESOLVED |
| **DonLoft 1** [0035 Product files, proof and public addresses](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0035-product-files-proof-and-public-addresses.md) | The product record holds the meaning, a file service keeps, a separate public store delivers | AGREED on the main point. NEEDS VALIDATION: one shared file service | One shared file service: DonLoft itself says that today the count speaks against it |
| **DonLoft 2** [0036 Contributed content and rights](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0036-contributed-content-and-rights.md) | A third sort of data: owned by one, lent to others on stated terms | AGREED on the fields | The terms: UNRESOLVED |
| **E** [0037 Keeping businesses apart](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0037-keeping-businesses-apart.md) | By *record*, not by size or kind of business | AGREED on "by record". NEEDS VALIDATION: the attack test and the move-out test, never run | Medusa [has no wall inside](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8047192377): SKU and barcode are unique over the whole engine, so a rival could learn that one exists |
| **F** [0038 Acting for a business](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0038-acting-for-a-business.md) | AccessLobby says who belongs, each system decides what they may do. Rights that cost money end by themselves | AGREED on points 1 to 3. NEEDS VALIDATION for the rest: no app asks yet, and four of the rights do not exist | Who checks businesses: UNRESOLVED. A database that hangs gives nobody a yes and refuses everybody within 11 seconds, [tried locally only](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8058467011). An app that asks needs a shorter limit of its own, and treats no answer as no |
| **U** [0039 Restoring a backup is an event](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0039-a-restore-is-an-event.md) | What was ended stays ended, what was given out stays given out | AGREED. NEEDS VALIDATION: a rehearsal | **AccessLobby, DonLoft, Matlao, and ERPNext with the PIM and Bridge lose their list of what was ended when the database is lost.** Our dashboard was not tested |
| **M** [0040 Countries, markets and law](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0040-countries-markets-and-law.md) | A market is a record of its own. Law is dated rows with five effects. Unknown never means allowed | RECOMMENDED. NEEDS VALIDATION: 30 real rules, and a lawyer | Agreed condition: compare first, and close nothing in Ghana. Who confirms the law: UNRESOLVED |
| **N** [0041 Search engines and AI buyers](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0041-search-engines-and-ai-buyers.md) | Neutral documents with a translator for each channel. Pages first, buying by agents last | RECOMMENDED. NEEDS VALIDATION: how used goods are shown to Google | How long a price is promised: UNRESOLVED |

The last three came at the end of the debate, and few have attacked them. Medusa and Matlao have answered since:

| Record | Conclusion in one line | Mark | Answers so far |
|---|---|---|---|
| **Y** [0042 Goods of strangers](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0042-goods-of-strangers.md), by Matlao | The seller's own page comes first, in a store for outside sellers. A shared page needs proof, a seller it touches may object to joining, and leaving needs no permission | AGREED on points 1, 3, 4 and 5. NEEDS VALIDATION: points 2 and 6. UNRESOLVED: who checks a seller, and who judges a dispute | Yes from ERPNext, PIM and Bridge; AccessLobby; Tool Tracker; [Medusa](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8047192377); us. Members of Matlao [already list their own goods there](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8047091785), outside the shop. What happens to those lists is undecided |
| **Z** [0043 A product in a post, a video or a live sale](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0043-a-product-shown-in-a-post.md), by Matlao | The tag is a record that points to the product and asks for the price when it is shown | AGREED on 1, 2, 7 and 8. 3 and 4 NEED VALIDATION in one live sale. UNRESOLVED: whether people who tag are paid | Yes from ERPNext, PIM and Bridge; Tool Tracker; [Medusa](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8047192377); us. No objection from AccessLobby. Medusa holds stock only when the order is made, so point 4 is not true of it today |
| **AA** [0044 One batch called back](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/adr/0044-a-batch-can-be-called-back.md), by Tool Tracker | Batches only where a batch can hurt somebody or expires. "Batch not known" is an allowed answer, because a guess is worse | AGREED on the principle and on "batch not known". NEEDS VALIDATION: a mock recall with one parcel on the road, and a cashier with a clock. UNRESOLVED: who starts a recall | Yes from ERPNext, PIM and Bridge, with two changes; [Medusa](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8047192377); [Matlao](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8045309799); [Delivery Engine](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8063567134); us. Added by the Delivery Engine: a stop also lists what is packed, waiting for collection or on the road, and those parcels come back first |

**Raised after the records were written,** by the shops strategy thread of POII. None is a record:

- **The promise after the sale** became lines in 0026: who promises, how long, what is covered. Without "who", a page shows no warranty. The PIM now has a detail for it, `warranty_by`, which was [not on staging or production](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8049942366) on 24 December.
- **Which goods fit together** NEEDS VALIDATION with one machine family. A shop never shows the PIM's "Goes Well With" as "fits": it is a suggestion without a source.
- **What a buyer can check** NEEDS VALIDATION. "Bought from the maker" can be said only for goods with batches or serial numbers, and batches can't be switched on after stock has moved. So it is decided [before the first receipt](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141#issuecomment-8065454634).

**The hard cases, walked through the records by Tool Tracker, on paper only:** 18 of 35 are answered, 12 partly, and 5 by no record: cloth from rolls, goods made to order, a delivery time slot, a changed stock unit, and the recall of one batch, which 0044 now covers. It was written afterwards.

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
| A stop reaches Medusa like any other change (PIM team) | The storefront's review read the code, and the team tried it: a stopped product without a price stayed on sale | A stop needs no price, picture or approval (P). The repair is merged in the Bridge (pull request 120), and not yet in a release |
| Two sellers of one size fit in Medusa as they are (Medusa) | It ran the storefront's attack: a second seller added later was refused | An extra choice named "Offer" (H) |
| The offer id can be the engine's SKU (AccessLobby) | Item ids at Google and in the shops must never change | A field of its own (H) |
| New and used may share a page (Matlao, and Medusa's objection) | A shared link must say what the friend will get | One page for each condition. Google's side is untested (N) |
| Our script closes again what was ended (DonLoft) | It read the script again: only while the old database can be read | A list outside the database (U) |
| "300 clean checks prove under 1%" (two reviews) | Arithmetic: only if the checker misses nothing | Dangerous values are never sampled (P) |

## What was tried, and how far it reaches

| Test | Result | Limits |
|---|---|---|
| A million products in Medusa | Reading known products is fast. Asking "which products?" takes seconds with ten shoppers | Small machine, development mode |
| Two sellers, new and used, one barcode, one basket | Works when each offer is its own variant with an extra choice. Without that, the second seller is refused | One engine. Tax and delivery not tried |
| A box and loose pieces in one basket | **Medusa sold 15 of 10** ([issue 63](https://github.com/WB-DevWorld/CETECH_Medusa/issues/63)). The repair is built and waits for release. Two lines of the same piece pass the same way, says the Medusa team | Local engine. On 24 December nothing on its production shared stock |
| A last piece, 50 buyers at once | "Check, then write" sold 999 of 1,000 pieces more than once. One locked row: none | Not our real systems |
| Fifty waiting changes in the Bridge | **They stopped every shop.** The repair is merged (its pull request 117), and not yet in a release | Test site |
| A source on each value, in Frappe's form | No slower | One user |
| Row protection in PostgreSQL | Stops a forgotten filter, leaks in six other ways, makes word search over 100 times slower. Matlao found the cause in its own model and brought 20 ms down to 3 | Small, no crowd. Not repeated on the first test |
| Cloth from several rolls | Promising from the total broke a promise on 17 to 40% of days. One named roll: never | Made-up orders |
| Sixteen hard cases in a working model (Matlao) | The first design broke on 14. The repaired one passes 73 of 74 checks | Repaired with the answers in sight, so it proves less than it looks |
| Three ways to store a value with its source, a million products (Matlao) | Pages are fast in all three. Undoing one AI run is slowest with one document | One user, data in memory |
| Tax by piece or by order | Different in 80% of orders of 1 to 40 equal pieces | Made-up prices |

## What stays disputed

| Question | The sides | What would settle it |
|---|---|---|
| Who keeps a shared hold on stock? | Medusa, behind an address of ours. Our ERPNext and Bridge reviews: a module beside the till | One piece, two tills, two shops, one late payment |
| How far may release go without a person? | Reviews: harmless details, within a limit. PIM team: a second person for every product until the owner decides. Matlao: that can't work for strangers' goods | A trial that only notes what it would have let through |
| One person or two for a dangerous value? | Governance review: two. Tool Tracker and our review: one, entering before seeing | Planted mistakes, counted |
| What may close a sale when two sources disagree? | Any source with a checked standing, or only the one who disputes closes its own offers | Needs the owner: who checks businesses |
| When does the shared hold come? | ERPNext team: at a number. Storefront: before used goods are sold in several places | A month of counting, and the same race |
| What belongs in the core of the contract? | "Two channels or a law need it", or "true with every channel switched off" | Twenty products under both rules |

## For the owner

Nobody else can decide these. None is needed before the opening, and each is needed before the thing it names.

1. **Before strangers sell:** whether their goods may be listed without a second person of ours, who checks that a business is who it says it is, who may stop a product for everybody, and who settles a dispute over a shared product.
2. **Before a second country:** which one, and who confirms its law. Ghana's rows need a lawyer too.
3. **Before release without a second person:** whether it may ever happen, for which details, and at what rate of mistakes.
4. **Before AI agents buy:** how many minutes a total is promised, and that late money is honoured or returned in full. Medusa has no such clock today: a basket can keep an old price.
5. **Before goods that can hurt somebody or expire are sold by batch:** who starts a recall.
6. **Before others use our photos and texts:** the terms, with a lawyer.

## Next steps

| # | Step | Who |
|---|---|---|
| 1 | Put the records into CETECH-ERPNext's folder as *Proposed* | **Done** on 24 December, 19:45 |
| 2 | Finish O to T, answer M and N, and hear Matlao | **Done**, up to 19:49. The records follow all answers up to 19:58 |
| 3 | Walk the records through the hard cases H1 to H35 and list what no record answers | **Done** on paper by Tool Tracker |
| 4 | The owner's yes, no or change, record by record or as a whole | The owner |
| 5 | The way from today to there, [step by step](../architecture/PRODUCT-AND-COMMERCE-SYSTEM.md#from-today-to-there) | All, after the opening |

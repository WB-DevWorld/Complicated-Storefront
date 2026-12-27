# The product information and commerce system we would build

**What this is:** the target, for the next 10 to 20 years, and the way there from today. It joins the decision records of all teams into one description. **What it isn't:** a plan that the owner has approved, or a description of what runs today. · **Date:** 24 December 2026 · **Who said what, and what is still disputed:** [the record of the debate](../decisions/product-and-commerce-architecture.md) · **The debate itself:** [issue 141](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141)

Letters such as (H) name the decision record behind a statement. The record has the proposals, the arguments for and against, the evidence and the mark. [The list with links](../decisions/product-and-commerce-architecture.md#the-decision-records) is in the record of the debate.

## The answer in short

If we built from the ground up today, we would build **a small strict core that outlives every tool around it**:

1. **Lasting ids of our own** for each product, version, pack, batch, piece and offer. Never used again. Barcodes and codes of others are attached to them.
2. **One writer for each fact.** No system holds everything, and no two systems write the same thing.
3. **Every value knows where it came from,** and "nobody looked" is an answer of its own.
4. **What a thing *is* stays apart from who *sells* it.** The seller, condition, price and terms are an offer.
5. **Shops, marketplaces and AI buyers get copies** that can be thrown away and rebuilt. Nothing is lost on the way without being named.
6. **Rules, countries and limits of channels are dated data,** so a new law or channel seldom needs a new design.
7. **Stopping is easier than starting.** A stop works at once and survives a comparison and a restored backup.
8. **Everything else waits for a number.** Event platforms, separate services and graph databases are added when a measurement asks for them, not before.

Why this and not more: what can't be repaired later is ids, history, sources and frozen orders. The rest can be exchanged behind a contract.

## The parts, and who owns which fact

```mermaid
flowchart LR
  S[Suppliers, staff, AI] -->|claims with a source| P[PIM: what it is]
  P --> B[Bridge: works out offers, sends and compares]
  E[ERPNext: goods, cost, price terms, books] --> B
  B --> C[Shop engines, marketplaces]
  B --> F[Search copy, feeds, AI buyers]
  C -->|orders| B
  B -->|orders| E
  D[Delivery Engine: rules and quotes] --- C
  A[AccessLobby: who may act for whom] --- P & E & C
  L[Files and proof] --- P
```

| Fact | One writer | Everybody else |
|---|---|---|
| Lasting ids, text, measures, safety facts, pictures' meaning | PIM | reads a copy |
| Goods on hand, batches, cost, price terms, tax booked, invoices | ERPNext | cost and supplier names never leave it |
| The offer | Worked out by the Bridge from three decisions people already make: where it is listed, its price, who sells in which shop. Nobody types it | reads a copy |
| Basket, payment, the order until it is handed over | the shop engine | ERPNext takes each order once |
| Delivery rules and quotes | Delivery Engine | asks |
| Who belongs to which business | AccessLobby. Each system decides what they may do there | asks when something changes, never on a page view |
| A file, its rights and its end | the file service. The PIM says what the file is *for* | uses a lasting address |

**Two things were both called "golden record"**, and that caused half of the argument. The *decided value* is the PIM's own answer after weighing its sources. Others may rely on it. The *joined page* collects the facts of all owners, to show and to find. Nobody edits it, reserves from it or charges from it. (G, H, Q)

## The model

**Six kinds of record, joined by links.** (R, H)

| Record | Meaning | Exists |
|---|---|---|
| Product | what the maker designed | always |
| Version | one exact form: red, size M | always |
| Pack (trade item) | what is handed over: one, a box of ten, a set. It has its own barcode, packed weight and dangers | always, and makes itself for a single piece |
| Batch | goods made or received together. A roll of cloth is one | when needed |
| Piece | one physical thing, with its own faults and photos | when needed |
| Offer | a seller's dated promise to sell | when it is for sale |

- **A simple product takes one form.** The other records make themselves. If staff meet the levels, the screen is wrong.
- **Pack or version?** If you open it and sell the contents one by one, it is a pack. If not, it is a version.
- **A detail is shared, counted or its own.** Voltage is shared by all versions. The content of a pack is counted. Packed weight and the transport number belong to the pack alone and are never inherited.
- **Condition is two facts.** *Found* on the piece or batch, *promised* on the offer. A piece may never fill an offer that promises more than it is.
- **An order is a frozen copy** of what was sold: the offer with its version, seller, price, tax, texts and warnings.

**Values.** (V, W, B)

- Each value points to the delivery, photo or person it came from. The way in writes the pointer. Nobody types it. Our measurements: 27% more space, no slower to read, and no slower form.
- Two times are kept apart: when it was true, and when we knew it.
- Five states: a value; none; doesn't apply; looked, and the source doesn't say; nobody looked.
- What can be measured, a measurement wins. What must be declared, such as ingredients and dangers, the maker wins. A source ranks by what was checked about it, never by what it calls itself.
- Numbers keep their unit as written, with one normal form beside it for searching.
- AI and suppliers propose. A dangerous value needs evidence that a person can see. Without it, it stays "nobody looked", and only the places that need it are closed.

**Classification.** (O, L) Four different things, each with its own life: the *kind* (which questions we ask), *what it is* (dated codes of outside lists, each with its release), the *shop's menu*, and *legal and customs classes*. No outside list is a key or a master. **Law never hangs on a shopping category.** It hangs on facts, on a class that the law itself defines, or on a customs code with its edition.

## Offers, prices and the last piece

- An offer names the pack or piece, the legal seller, the shop, the marketplace, the condition promised, countries, currency, price rules, the place the goods leave from, terms and dates. (D, H)
- **A contract with a business is a price rule for a buyer,** not an offer. It never enters the public catalogue or the search copy.
- **One place decides a price.** People set the rules in ERPNext, the offer module gives one answer with the rule that won, and the engine applies it.
- **A price on a page is information. It becomes a promise when payment starts,** as one total for one buyer, and it ends when its first part ends. Once the buyer has pressed the pay button, late money is honoured or returned in full. (H, J, M, N)
- **Shown stock is a hint, a hold is a promise.** (T) In steps: a single piece has one selling place; ordinary goods have a small reserve and a warning at the till; a shared hold for tills and shops comes when oversells pass a stated number.
- **Delivery is worked out for a basket, a place and a moment.** Facts about the goods stay with the goods, and rules stay with the carrier. An answer that somebody acted on is kept. (J)

## Release, stops and corrections

- Three questions, not one "approved": may it be sold *here*, is each fact good enough, is it nice enough? Only the first stops a sale. (P)
- Rules are rows with a place, dates, a source and an owner. A new rule runs first as a trial that lists what it would close.
- **Stop:** any named, trained person, at once, with a reason. It needs no price, picture or approval to travel. On shared goods a business stops only its own offers. **Lifting** needs the source and a second person.
- **No comparison and no backup may lift a stop.**
- A correction finds every place the value went, sends there first, and is closed when each channel was read back or is marked as unreadable.
- A second person approves each product until the owner decides otherwise.

## How data moves

- **State, not commands.** A message says that product X is now at version 42. Repeats and disorder do no harm. (C)
- **The comparison is the guarantee, messages only make it quick.** It checks what we wanted, less the losses recorded by name, with what the shop holds, and asks the owner again just before it writes.
- **Each owner numbers its own group of facts.** Each shop has a lane of its own, so one slow shop stops no other.
- **A restored backup is an event of its own.** (U) What was ended stays ended: removed people, stops, files taken down, refused values. What was given out stays given out: codes. Until a person has looked, only "less stock" and "off sale" go out.
- **A channel's limits are a dated file**, read by the program that sends. Before sending, each fact is whole, converted, split, left out *and reported*, or refused. Identity, contents, condition, safety warnings, age and country limits and the seller are never left out. If a channel can't show one, the product isn't sold there. (S)
- **A shop engine passes one test:** empty it, rebuild it, and every old address leads to the same thing or says that it ended. (G, X)

## Countries, search engines and AI buyers

- **A market is a record of its own:** a dated promise to sell to certain buyers. It points to countries, languages, currencies, sellers and tax rules. (M)
- **Law is dated rows with five effects:** need a fact, need a document, show something, refuse, ask a person. *Unknown never means allowed.* A country without confirmed rows is closed.
- Warnings are legal texts and not translations. Tax, rounding and currency decimals are data with dates.
- Dangers are a record of the pack as it travels, and customs codes are decisions with a country, an edition and a name. (K, L)
- **We build for no single AI protocol.** One plain product document and one plain offer document, with a small translator for each channel. First complete pages, then feeds, then a catalogue that agents can read, and buying by agents last. (N)
- **"Which products?" is asked of a search copy, "how much, and is it there?" of the engine.** The copy holds only what a stranger may see. (I)
- An AI agent is never treated as a person. It has its own identity, acts for a named person and business, within a limit, and is checked again when the order is placed. (F)

## Many businesses

Separate by *record*, not by size: a business's books live at its own site, goods in somebody's care are a batch with an owner, and the offer lives in the market. Three sorts of data: shared facts, private data, and *contributed* content that belongs to one business and is lent to others. A business id stands on every private record we build, and on every copy. A bought engine gets nothing that is secret. (E, F, DonLoft's records)

## What kind of rule is it?

| Kind | Examples in this design |
|---|---|
| **Formal standard** | GTIN and its rules (GS1), UUID (RFC 9562), Digital Link (GS1), country, currency and language codes (ISO, IETF), customs list (WCO), describing where data came from (W3C PROV), message envelopes (CloudEvents, an open specification) |
| **Law** | Product safety, consumer rights, passports and AI marks in the EU; Ghana's Electronic Transactions Act. *Read by us, confirmed by no lawyer* |
| **A platform's rule** | Google Merchant Center, OpenAI's feed, Shopify's and Jumia's limits, Medusa's whole-number quantities, the shopping protocols for agents |
| **Common practice** | schema.org names, the outbox (a change and its message saved in one step), offers apart from products, holds beside the ERP |
| **Architects' advice** | One writer for each fact, modules before services, search from a copy |
| **Our own proposed rules** | "Nobody looked", the five effects of law, any no wins, one form for a simple product, all limits and minutes in the next table |

Standards are used at the edges and as words. None of them is our database.

## What waits, and the number that starts it

All numbers are proposals. Each needs a place where it is measured and a person who looks at it every quarter (A).

| Part | Starts when |
|---|---|
| A search engine | Search takes over 0.5 seconds with ten shoppers at once, or the shop's memory for the catalogue passes its limit, on a copy with twice today's products and the expected offers for each |
| A shared hold for stock | Oversells pass 1 in 1,000 orders, or one piece must be live in two places |
| An offer record inside the engine | A product has over 200 variants because of its sellers |
| The Bridge as a program of its own | Sending slows the tills, or an outside business joins |
| A shared market store with its own wall | *Before* the first outside seller signs |
| An event platform | Five independent readers, or a queue that stays over five minutes behind |
| A product passport service | Nine months before the first sale to the EU of goods that need one. We join one, we don't build it |
| Trade lists such as ETIM or GPC | A named partner asks |

## From today to there

**Nothing here changes code before the opening** (planned for 28 December 2026 when this was written, moved to January 2028 since), except faults that a team repairs anyway. **No record is built before twenty real products have gone through,** except what can't be added later.

| Step | What | Today | Who |
|---|---|---|---|
| **1. Repair what can mislead or stop a sale** | "Nobody looked" is no longer sent as "no" or "new"; a stop works in every shop; a lane for each shop; a box and loose pieces in one basket are added up; an old link never shows another offer | Found or confirmed in this debate. Some repairs are already in pull requests | Bridge, PIM, Medusa, storefront |
| **2. Put in what can't be added later** | Lasting ids beside today's codes; source and state on each value; both times; the edition beside each customs code; the version of its kind on each family; a list of what was ended, outside the backup | Codes come from counters; values keep no source | PIM, ERPNext, Bridge, AccessLobby, DonLoft |
| **3. Twenty real products** | On one form, among them a set, a used piece and a box. Count forms, minutes, wrong inherited values and lost facts | The kinds have met no real product yet | Shop staff, PIM team |
| **4. The offer** | The Bridge writes down the offer that it already works out, with a revision. The order keeps it | Worked out in memory and thrown away | Bridge, Medusa |
| **5. Verdicts beside approval** | Rules with place and date, compared with today's approval and blocking nothing | One approval for everything | PIM |
| **6. Channel files** | Medusa, WooCommerce and Google first, then one unlike channel as proof | Limits stand in program code | Bridge |
| **7. Ghana as the first market** | About ten rows of law, confirmed by a lawyer; currency decimals and rounding as data | One country is assumed in places | Storefront, ERPNext, the owner |
| **8. The rehearsals** | Rebuild a shop from nothing; restore yesterday's backup; read one business as another; move one business out | None has been done in this way | All |
| **9. Growth** | Whatever the table above starts | | |

Steps 4 to 7 can run side by side once step 3 has shown that the model fits.

## What it can't do yet

Said openly, because each would otherwise be found by a customer:

- **Cloth from several rolls.** Each order needs one named roll, and our stock holds don't name rolls. Whole pieces or fixed lengths until then.
- **A sofa made to order from 720 combinations.** Nobody has built a price by rule.
- **A stock unit that changes from box to piece** after goods have moved.
- **A maker who shrinks the pack and keeps the barcode.** No structure notices. Weighing does.
- **One bad batch.** Nothing records which batch left with which order, so a recall would call back the whole product. Record 0044 (AA) proposes how.
- **A restore after the database is lost.** At ERPNext with the PIM and Bridge, at DonLoft, Matlao and AccessLobby, the list of what was ended is lost with it. A backup would bring back what was removed. Our own dashboard wasn't tested.
- **A recall of copies that outside AI agents hold.** They can be corrected in public, not taken back.
- **A country without postcodes, or with writing from right to left,** is a small project and not a row of data.

## How it stays good for 20 years

1. **The yearly test:** a new person rebuilds the catalogue from the export and the records alone, without asking anybody.
2. **The hard cases** (H1 to H35 in issue 141) are run against each new design and each new channel.
3. **Outside lists and laws carry dates.** An overdue review warns first and then closes new sales.
4. **Records are replaced, not edited.** A record that no longer holds gets a successor that names it.
5. **Each trigger has a person.** Without a place where it is measured and somebody who looks, it is only a hope.

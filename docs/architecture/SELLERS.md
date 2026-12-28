# Sellers in a store

How another business comes to sell in one of our stores, on which terms, and who stops it. Code: `backend/src/sellers/` and `dashboard/src/sellers.ts`, tests in `backend/tests/sellers.test.ts` and `dashboard/tests/sellers.test.ts`.

**State, 28 December 2026.** Joining, the check, terms, suspension and limits are built in the back end and tested on one computer. **No store takes sellers:** each has to be a marketplace in the registry and be opened by the platform, and the back end runs on no server. The screens for staff and for sellers are built too, and off until `BACKEND_PARTS` on the dashboard names `sellers`. [Disputes and ratings](DISPUTES-AND-RATINGS.md) have a page of their own.

A store with one seller, our own company, has nothing of this. It sees no word about sellers.

## From the invitation to selling

1. **The platform opens a store to sellers.** The store's staff say which commission and how many days until payout a new seller is offered, and publish the terms.
2. **Staff invite,** by themselves or because [the business asked](ASKING-TO-JOIN.md). The link shows once and works for seven days, for one person. The database keeps only its fingerprint.
3. **The person opens it, signs in with AccessLobby and accepts.** They are the owner of a new application.
4. **They fill in who they are and what they sell,** read the terms, agree, and send it. They agree to the commission and days that the page showed. When the store changed them meanwhile, they have to look again.
5. **Staff approve, send back or refuse.** Sending back and refusing need a reason, which the seller reads.
6. **With the approval** the registry gets the business, its place in this store and its terms, all in one database transaction. Somebody approved before with the same person, name, country and registration number is the same business. Whoever left and comes back gets the same place again.

Nobody signs in to Medusa for any of this, and nobody ever will.

## The screens

| Who | Where | What for |
|---|---|---|
| A store's staff with the permission `sellers.manage` | `/admin/sellers` in the dashboard | Invite, check, suspend and close sellers, publish terms, set the commission, days and limits, choose where staff are told what waits |
| A store's staff with `sellers.judge` | The same page | [Judge disputes](DISPUTES-AND-RATINGS.md), look after the emails about them, read ratings before others do |
| The platform owner | The same page | Also: open the store to sellers, call it a trial, choose who checks and who judges |
| Those who sell | `/selling`, on the dashboard's address | Apply, read and agree to terms, see how they stand, pause, leave, let others help |

- **Sellers are no staff.** They sign in with AccessLobby, and the page knows them only by that session. The back end checks at each question whether they work for the seller they name. Somebody else's place is answered like one that doesn't exist.
- **A store with one seller shows no word of this:** no menu entry, no page, and no permission in its list of roles.
- **From a place to its disputes:** the page `/business/<place>` links to `/business/<place>/disputes`, which leads on to the seller's own page.
- **Another part of selling adds its page** (offers, [delivery](DELIVERIES.md#the-ways-of-delivery-that-a-seller-offers), orders, money) as one line in `TABS` in `dashboard/src/app/(selling)/selling/[id]/page.tsx`.
- **The terms start with a draft** (`DRAFT` in `dashboard/src/components/seller-words.tsx`) that says about itself that no lawyer has checked it. The pages are in English only.

**Switch on:** the back end runs with the registry, the store is a marketplace there ([how a business opens one](OPENING-A-STORE.md#a-marketplace)), and `BACKEND_PARTS` on the dashboard names `sellers`. Then the platform owner opens the store under Sellers, Terms and settings. **Go back:** take the word out. The pages are gone, and what was written stays in the back end.

## Who decides

| Question | Setting of the store | From the start |
|---|---|---|
| Who checks a new seller? | `checked_by`: the store, or the platform alone | The store |
| Who judges a dispute? | `judged_by`: the same ([how a dispute goes](DISPUTES-AND-RATINGS.md)) | The store |

**The platform can overrule the store in both, and never the other way round.** What the platform refused, suspended or closed, only the platform can take back. The two settings, and whether a store takes sellers at all, are the platform's. *The owner hasn't confirmed this split yet. It is a setting, so another answer needs no new code.*

**Nobody decides in favour of their own seller.** Staff may sell in the store they work for. Whoever applied, or has any right at that business, can't approve, send back, end a suspension, change limits, judge a dispute, write in it as staff, look after its emails, or read ratings for the store. Another person does it. This counts for the platform's people too. Suspending, refusing and closing stay possible, so that a seller can't stop staff by giving them a right. Two things it can't see: a second account of the same person, and a change of the store's settings, which count for all sellers and stand in the history.

## States

An application is being filled in, waiting, refused, withdrawn or approved. After the approval the place is one of these:

| State | Why | Who ends it |
|---|---|---|
| Active | | |
| Paused | The seller wants to stop for a while | The seller |
| Suspended | The store or the platform stopped the seller, with a reason. Or the seller hasn't agreed to new terms in time | Whoever suspended, or the platform. For the terms: the seller, by agreeing |
| Closed | For good. The seller left, or was closed with a reason | Nobody. A new invitation begins anew |

Several reasons can hold at once, and each is kept by itself: a seller who had paused and is then suspended is paused again afterwards. A suspended seller can't leave alone. Paid orders are still delivered and refunded in every state.

## Terms

- **Each public version is kept as it was,** with who agreed to it and when. Nothing changes or deletes one.
- **A new version gives sellers 14 to 180 days** (30 unless said otherwise). Whoever hasn't agreed by then is suspended until they do. New applicants agree to the newest version at once.
- **Terms need a lawyer.** Staff have to say that a lawyer has checked the text. Without that, nothing can be published, except in a **trial**: the platform's mark on a store that tries selling with sellers we know. Such a text is a draft and is shown as one. A trial ends only when checked terms are public.

## Money waits longer at first

A new seller is offered two figures: the days from delivery until payout while new (14), and the usual ones (7). At the approval both go to the registry, the second with a later first day, so nothing has to remember to change them. Only the registry's terms count for money.

## Limits for new sellers

For the first 90 days a seller may have 50 offers at once and 20 paid orders that aren't sent yet. The three numbers are settings of the store. Staff can lift the limits early for one seller, or keep them on. The registry holds what counts, with its last day: `Registry.limitsOf(place)`. This area writes it there at the approval and with each change of the settings or of one seller. *The numbers are the builders' choice.* Offers and orders are other areas, which refuse what goes beyond.

## What a seller's people may do

Until the approval there is one person: whoever took the invitation. The approval gives that person the place in the registry, as its owner, and changes nothing for anybody else. From then on the registry alone says who may do what, and the owner invites and removes people on the page that every business has, `/business/<place>` ([who may do what](BACK-END.md#who-may-do-what)). The pages at `/selling` ask it at every step:

| To | Somebody needs |
|---|---|
| Open the page and read whose place it is | Anything there, or in the whole business that sells |
| Read the details, the terms and what happened | `seller.see` |
| Change the details | `seller.profile` |
| Pause, sell again, leave | `seller.close` |
| Agree to terms | To be an owner |

Whoever applied is no more than the others afterwards. Once removed, they see nothing here, and applying again with the same facts makes another business instead of opening the old one. After a place is closed its people keep what they have, because orders and money are still to be settled, and it is still there when the seller comes back.

## What is kept about people

A seller's contact person, address, email and phone, registration and tax number, and the names of those who applied, agreed or changed something. Who works there is the registry's, and the store's staff read their names too. The store's staff and the platform see them, and the seller's own people. **No bank account is kept here.** The history names a seller only by its number in the store, and the seller never reads which person of the staff decided.

## Emails to sellers

**Built, off in every store, never tried with a real mail service.** Code: `backend/src/sellers/notices.ts`. The platform switches them on for each store, under Sellers, Terms and settings. That is refused without a sender for the store in `MAIL_SENDERS` and `DASHBOARD_ORIGIN` on the back end. What happened before that moment is never told.

| About | When | Once for each |
|---|---|---|
| A new order | Its part is paid | Part |
| The order is cancelled | The whole part is, and the seller had the email above | Part |
| A return | Somebody asked for one | Return |
| A payout | Staff wrote down that it was paid | Payout |

- **In it:** the order's number, pieces, an amount and a link. Never the customer's name, address or words. In a trial or with test money the subject begins with "[Test]".
- **Language:** English or French, as the seller chose under Your details, or else French in countries where French is spoken, and English elsewhere. Their screens are in English only.
- **None is lost:** each begins as a job, written together with the change itself, and is tried again for about a day and a half. Then it lies with `messages`, which tries for 72 hours. **None goes out twice:** its key is there for ever.
- **To whom:** the email address of the seller's application. Without one nothing is sent, and `seller_not_told` stands in the log. Someone who helps the seller gets none.
- **Not told:** goods of the store's own business, and the cancelling of only some pieces. A seller who cancels or writes down a return gets the email too.

[Emails about disputes](DISPUTES-AND-RATINGS.md#emails) don't depend on this setting. Neither do the two that protect a seller's money: that [another account](RECEIVING-ACCOUNTS.md) was asked for, and that the seller's email address was changed, which goes to the old address.

## When a seller is paid

That follows [the store's rule](SELLER-LEDGER.md), and the seller's page says it in the words of that rule. With `later` the store pays out after the agreed days. With `divided`, the usual one, Paystack gives the share with each payment. What goes back to a customer is then kept from the next sales, and the agreed days have no effect. A customer who opens a dispute reads nothing about the seller's money, because it waits only under the first rule.

## Walls

Each table carries the store and the business that owns it, and the database shows an area's work only the rows of the store it works for. Seven questions have to look over all stores, because a person, a link or the clock names none: whose application this is, where a link leads, who is late with new terms, which disputes time has decided, which emails about them are on their way, whose days to answer are nearly over, and which staff to tell what waits. They are in `whose.ts`, with the fetching of the history, and nowhere else.

## For other areas

This area works out why somebody may not sell, and tells the registry the place's status. Ask the registry whether a place may sell, never this area.

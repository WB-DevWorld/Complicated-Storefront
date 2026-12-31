# Leading staff through the work

How the dashboard tells staff what waits for them, what to do now, whose turn it is and what comes after. **Built and tested in a real browser with made-up work. No member of staff has tried it yet**. It is on staging with the dashboard, and in no production ([hosting](../runbooks/HOSTING.md)).

It covers what the dashboard owns: customers' questions, returns, requests for a price, what customers ask for, and the shop's side of an order. ERPNext, the PIM and the Commerce Bridge have their own screens and their own teams.

## The rules

1. **Staff begin at "Your work".** The first page lists what waits, for this person only, in every shop where they may do it. Each line opens the work itself and not a list.
2. **Every piece of work has its steps on top**: done, now and not yet, in words and not only in colour. Under them one sentence says what to do now, and a mark says whose turn it is.
3. **One next thing.** The step's own button stands there and is the only filled one. Correcting an earlier step is folded away.
4. **Finishing leads on.** The next piece of work opens by itself, with a line that says what was just finished and a way back to it. When nothing is left, the page says so.
5. **One way back**, to the list as it was: the same view, search and page.
6. **Looking changes nothing.** The state is read from the server each time, and never from the address.
7. **Nothing typed is lost.** An answer stays in that tab of the browser until it is sent, also when a customer wrote in between or the connection failed.

## The steps

They stand in one file, `dashboard/src/journeys.ts`, so that the first page, the lists and the work always say the same.

| Work | Steps | Who goes on after it |
|---|---|---|
| Question | Customer asks, we answer, customer reads it, finished | The customer. If they write again, it comes back by itself |
| Price for many pieces | Customer asks for a price, we send a price, customer decides, finished | The customer, then whoever makes the order in ERPNext |
| Return | Customer asks, we decide, we tell the customer, goods come back, we pay back, finished | Refund in Medusa, stock and credit note in ERPNext |
| Refused return | Customer asks, we decide, we tell the customer, finished | Nobody |
| Asked for | Customers ask, we decide, we buy it, on its way to us, in the shop | Purchasing and receiving in ERPNext, then the PIM. The shop tells the customers by itself |
| Asked for, and we can't get it | Customers ask, we decide, we tell them | Whoever answers customers |
| Order | Ordered, paid, packed, sent, delivered | ERPNext and Medusa: [sending an order](../runbooks/SENDING-ORDERS.md) |
| Order to pick up | Ordered, paid, packed, ready to collect, collected | The same |

After each decision about a return, the request waits for us until somebody has written to the customer. Before, an agreed return could be left without a word.

## Orders

Staff pack and send in ERPNext and Medusa, never here. The order's page says what to press where, for the step it is at. The words come from [sending an order](../runbooks/SENDING-ORDERS.md): **change both together** (`Do` in `dashboard/src/components/orders.tsx`). "Done? Look again" reads the order from Medusa once more, and says so when nothing has changed there. "Open this order in Medusa" shows when `MEDUSA_URL` is an https address. Somebody without a sign-in there reads whom to ask: a brand gets none ([why](BRAND-ORDERS.md#what-stays-in-medusa-and-why)).

| List | What is in it |
|---|---|
| To pack | All of the money is there, and not everything is packed |
| Payment to check | The customer says they paid, and nobody has found the money. Never packed from here |
| To send or hand over | Packed, and still with us |
| Needs a look | Partly paid, partly paid back or partly sent |
| On its way | Sent, not delivered yet |

The lists hold the last 90 days, whoever has waited longest first. A "+" beside a number means that there were more orders than one look could read.

## What each person sees

It follows the [permissions](BRANDS-AND-STAFF.md) and adds none. Where the next step is somebody else's, the page names who that is and shows no button. An empty list means that nothing waits *for this person*.

## Before and after

Clicks counted on the screens with the same made-up work, from the first page.

| Task | Before | Now |
|---|---|---|
| Open the order that has waited longest to be packed | 2 clicks, from a list of all orders, newest first | 1 click |
| Know what to do with it | Not said | On the page, step by step |
| Answer two questions | 6 clicks: list, question, send, back, question, send | 3 clicks: question, send, send |
| Agree to a return | Choose from a menu, and find the instructions after | 1 button at the step |
| Decide to buy something | A form of five fields | 1 button, and two fields that may stay empty |
| Find agreed returns that wait for goods | No list | "Returns under way" |
| Find customers nobody told that we can't get it | No list | "Customers to tell" |

## Tested, and not tested

`dashboard/tests/journeys.test.ts` tries every step. `dashboard/tests/staff-workflow.test.ts` walks a day in a real browser as three kinds of staff, at 390, 768 and 1280 pixels, light and dark, with the automatic WCAG 2.2 AA check on each step, and with a customer who writes in between.

**Not tested:** a person who sees it for the first time and gets no help; a screen reader used by somebody who relies on one; a real order in Medusa and ERPNext followed from this page; a server.

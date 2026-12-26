# Asking for what a shop doesn't have

How a customer asks for something that is sold out, comes in another size or kind, or isn't in the shop yet, and how that becomes one line for whoever buys. **Built, and switched off in every shop.** Tested with both apps, two shops, and a pretend Medusa and mail service; no real customer or staff has used it.

It stands on [customer support](CUSTOMER-SUPPORT.md): the same list, the same private page, the same emails. Read that first.

**It is a question and not an order.** Nothing is paid, kept aside or bought by it. The page says so.

## From the question to the goods

| Step | Who | Where |
|---|---|---|
| 1. A customer asks | The customer, or staff who write it down for somebody in the store, on the phone or in a chat | Shop, or "Asked for" in the dashboard |
| 2. The same wish of many people is one line | By itself for a sold-out product. Staff put two names for one new thing together | Dashboard |
| 3. Look whether another store or warehouse has it. If not, a Material Request | Whoever buys | ERPNext |
| 4. Its number, and how far it is | Whoever buys writes it on the line, so that nobody buys twice. Customers see "We are buying it" and the expected day on their page, never the number | Dashboard |
| 5. Bought, received, priced, published | ERPNext, the PIM and the Bridge. Nothing here takes part | ERPNext, PIM, Medusa |
| 6. It can be bought in the shop | The shop looks at Medusa every five minutes, and tells each customer once | By itself |

**Not here yet:** a Material Request that makes itself, and ERPNext telling how far it is. Both need an address at the Bridge or ERPNext (E8 in [the requests](../plan/REQUESTS-TO-TEAMS.md)). Until then steps 3 and 4 are done by hand. The form is agreed: the line already keeps every field it needs (reference, item number or words, what is missing, quantity, customers, earliest day, towns, and for whom).

## For the customer

| Missing | Where the shop offers it |
|---|---|
| Sold out (`back`) | In place of "Add to basket", in every design: "Tell me when it is back" |
| Another size, colour or kind (`version`) | On every product page |
| Not in the shop (`new`) | Where a search found nothing or only something like it, and on the help page |

The form asks what, how many, a name, and an email **or** a phone number. Folded away: for own use, many pieces, or a business; the town or store; the day it is needed; anything else. It works without scripts, in English and French. When the product can be bought after all, the customer is sent to it.

Afterwards the customer has a private page, `…/help/talk/<link>`. It shows how far it is, takes a message, and has "I don't need it any more": nobody writes to them about it again.

**When it is back,** each gets one email with a link to the product. "Back" is judged for the country each customer asked from, with the rule the lists use for "In stock". Somebody who gave only a number becomes a waiting question for staff, with a note to call. After a year nobody is told any more.

**For something new,** staff write down the item number ERPNext gave it. Once the shop sells a product with that number, everybody who asked is told in the same way, that the shop has it now. This can take about ten minutes: the shop keeps its own list of products for five, and looks the number up there.

## For staff

"Asked for", in the dashboard's menu. Most wanted first, with customers, pieces and the earliest day needed. Somebody who asked twice counts once, with the larger number; the same phone number typed in two ways is one person.

| Permission | May |
|---|---|
| `wants.manage` (owner, administrator, store manager, product manager, order manager) | See the lines, say how far each is, put two together, take one request out. **No names or contacts** |
| `support.answer` | See the lines, open each customer's request, write to everybody who waits, write down what a customer asked for elsewhere |

- Two lines that each have a Material Request can't be put together until that is settled in ERPNext. Two different products of the shop never can.
- Whoever only waits for a sold-out product isn't in "Waiting for us". Somebody who also wrote something is. The shop's mailbox gets a notice for the first of them, not for each.
- "Write to everybody" doesn't answer a message that came in while somebody was writing it.
- "Download the open ones" is a file for whoever buys: item, description, quantity, needed by, and a reference such as `north-want-12`. Nothing about a customer.

Each shop has its own lines. Two shops that want the same item are two lines, because two companies may buy it.

## Switching it on

In the dashboard: Shops, the part "Help", "Customers can ask for what the shop doesn't have". In the server's file:

```json
"support": { "list": true, "wanted": true }
```

It needs everything the [list of questions](CUSTOMER-SUPPORT.md#switching-it-on) needs: the dashboard online, `orderEmails` with its password, and `brand.email`. Without them no link is shown. `BACK_SECONDS` changes the five minutes.

Before switching it on: somebody looks at "Asked for" every working day, and the privacy page says what is kept.

If the dashboard is away when somebody asks, the whole request goes to the shop's mailbox, and says that this customer has to be told by hand.

## In the code

The shop: `src/lib/wanted.ts` (the form), `src/lib/back.ts` (is it back?), `src/lib/requests.ts` (asks and tells the dashboard), `src/components/wanted.tsx`, `src/text/wanted.ts`, `src/settings/support.ts` (what the two say to each other). The dashboard: `dashboard/src/wants.ts`, `dashboard/src/components/wants.tsx`. Tests: `dashboard/tests/wants.test.ts`, both apps together in `dashboard/tests/asked-for.test.ts`, and the pages in `tests/access/pages.test.ts` and `tests/access/designs.test.ts`.

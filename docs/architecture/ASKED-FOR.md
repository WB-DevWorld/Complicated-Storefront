# Asking for what a shop doesn't have

How a customer asks for something that is sold out, comes in another size or kind, or isn't in the shop yet, and how that becomes one line for whoever buys. **Built, and switched off in every shop but one test shop on staging.** Tested with both apps, two shops, and a pretend Medusa and mail service; no real customer or staff has used it. On staging one test request, described in words, went from the dashboard to ERPNext by itself on 26 December 2026. A request for a real item was not tried there yet.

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

Steps 3 and 4 are done by hand until the shop has a login for ERPNext. Then they [happen by themselves](#sent-to-erpnext-by-itself).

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

"Asked for", in the dashboard's menu. Most wanted first, with customers, pieces and the earliest day needed. Somebody who asked twice counts once, with the larger number; the same phone number typed in two ways is one person. "To decide" and "Customers to tell" are lists of their own, and each line leads from one step to the next: [leading staff through the work](STAFF-WORKFLOW.md).

| Permission | May |
|---|---|
| `wants.manage` (owner, administrator, store manager, product manager, order manager) | See the lines, say how far each is, put two together, take one request out. **No names or contacts** |
| `support.answer` | See the lines, open each customer's request, write to everybody who waits, write down what a customer asked for elsewhere |

- Two lines that each have a Material Request can't be put together until that is settled in ERPNext. Two different products of the shop never can.
- Whoever only waits for a sold-out product isn't in "Waiting for us". Somebody who also wrote something is. The shop's mailbox gets a notice for the first of them, not for each.
- "Write to everybody" doesn't answer a message that came in while somebody was writing it.
- "Download the open ones" is a file for whoever buys in ERPNext, without what other businesses sell: item, description, quantity, needed by, and a reference such as `north-want-12`. Nothing about a customer.

Each shop has its own lines. Two shops that want the same item are two lines, because two companies may buy it.

## Sent to ERPNext by itself

**Built, and off for every shop until the owner types its login.** Tested against a pretend ERPNext that keeps the Bridge's rules, and walked twice with the real ERPNext, Bridge and Medusa code on 26 December 2026. Not yet on staging. The Bridge's side is [their page](https://github.com/WB-DevWorld/cetech_commerce_bridge/blob/main/docs/CUSTOMER_REQUESTS.md), part "The online door, for a shop's team"; what we agreed is in [issue 206](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/206).

The dashboard looks every five minutes. It sends each open wish as one line: goods, pieces, how many customers, earliest day, for whom, and the towns. **Never a name, a contact or a customer's own words.** ERPNext puts it on the company's draft Material Request, which a buyer checks and submits.

| What happens | What the dashboard does |
|---|---|
| More or fewer want it | Sends the same line with new numbers |
| ERPNext says it is ordered already | Leaves that line. What is still missing goes as a second line, with only the customers who aren't in the first |
| Nobody wants it, or staff say "We can't get it" | Takes the line back. What is ordered already comes, and is sold as stock |
| The goods are in the shop and every customer was told | Tells ERPNext so, which frees the pieces for others |
| Every customer was told, and ERPNext still waits for some of the pieces, such as broken ones | Tells ERPNext so as well. It accepts that once some of the order came in (Bridge pull request 150). When none did, the wish's page asks for its staff to finish the line |
| Two wishes are put together | One line stays, the other is taken back |
| Staff write the item number of something new | Replaces the line in words, unless ERPNext knows the goods already |
| ERPNext's staff close a line without goods | Sends nothing more, and says so on the wish's page |
| ERPNext refuses a line | Shows its reason on the wish's page and tries again every hour |
| ERPNext doesn't answer | Tries again in the next round. The line keeps its reference, so nothing is bought twice |

- The Material Request's number appears on the wish, and "Not decided yet" becomes "We are buying it". A number that staff typed is never changed, and a wish that has one before anything was sent stays with them.
- The day ERPNext gives is the one the Material Request asks for. Only staff see it, because no supplier has promised it.
- A sold-out product goes by Medusa's own code (`sku`), as an order does, and never by the number people read: two ERPNext items can share that one.
- **What an outside business sells never goes to ERPNext.** The shop's server says whose the product is, from Medusa's `metadata.core`, and the wish keeps it (`outside`). A wish from before that is known by our id in place of a code (`ver_…`). A line that ERPNext has already is taken back. The wish's page tells staff to ask that business, the dashboard's first page lists it for whoever buys, and "Download the open ones" leaves it out, because that file is made for ERPNext. Two wishes of different businesses can't be put together. A customer's own words that are put together with an outside business's product stay out of ERPNext too.

**To switch it on for a shop,** after customers can ask there:

1. ERPNext's System Manager follows "The online door" on the Bridge's page: a login that may do nothing else, the tick on the shop's Store Connection, and its Company and Warehouse for orders.
2. The owner types two values on the dashboard's server and starts it again: `ERPNEXT_URL`, with https, and `ERPNEXT_LOGINS`, as `<shop's key>=<API key>:<API secret>`, with a space between shops. Never in a file or a chat.
3. Ask for one sold-out product. Within five minutes its page under "Asked for" says "On a Material Request".

To stop, take the shop out of `ERPNEXT_LOGINS`. Lines that ERPNext has stay there, and buying goes on by hand. `wants_not_sent` in the log means that ERPNext didn't take a shop's login or didn't answer ([operations](../operations/OPERATIONS.md)).

## Switching it on

In the dashboard: Shops, the part "Help", "Customers can ask for what the shop doesn't have". In the server's file:

```json
"support": { "list": true, "wanted": true }
```

It needs everything the [list of questions](CUSTOMER-SUPPORT.md#switching-it-on) needs: the dashboard online, `orderEmails` with its password, and `brand.email`. Without them no link is shown. `BACK_SECONDS` changes the five minutes.

Before switching it on: somebody looks at "Asked for" every working day, and the privacy page says what is kept.

If the dashboard is away when somebody asks, the whole request goes to the shop's mailbox, and says that this customer has to be told by hand.

## In the code

The shop: `src/lib/wanted.ts` (the form), `src/lib/back.ts` (is it back?), `src/lib/requests.ts` (asks and tells the dashboard), `src/components/wanted.tsx`, `src/text/wanted.ts`, `src/settings/support.ts` (what the two say to each other). The dashboard: `dashboard/src/wants.ts`, `dashboard/src/components/wants.tsx`, and `dashboard/src/want-lines.ts` for ERPNext. The same again in `backend/src/service/`, [switched off](BACK-END.md#how-what-customers-ask-is-switched): until one of the two goes, change both. Tests: `dashboard/tests/wants.test.ts`, `dashboard/tests/want-lines.test.ts`, both apps together in `dashboard/tests/asked-for.test.ts`, and the pages in `tests/access/pages.test.ts` and `tests/access/designs.test.ts`.

# A business asks to join

A page in a shop, `/sell-with-us`, where any business asks to sell there or to open a store of its own. Staff read the requests in the dashboard and say yes or no. A yes makes the one-time link that staff could always make: [the seller's invitation](SELLERS.md) or [the link for whoever opens a company's shops](OPENING-A-STORE.md). From the link on nothing is new.

**State, 28 December 2026: built, switched off, and on no server.** VERIFIED on one computer with made-up businesses by `backend/tests/joining.test.ts`, `tests/web/joining.test.ts` and `dashboard/tests/joining.test.ts`, the last one in a browser, on a phone's width too.

## What the business types

What it wants, its name, its country, one email address and what it sells, in at most 500 characters. Nothing else: no name of a person, no phone number, no tax number, no file. The page says that this is a question and no application, that it promises nothing, and when it is deleted.

**Nobody has proved anything.** A stranger can type the name of any business and any address. Staff read that above the button, with the advice to ask the business in a way they found themselves.

**No email leaves,** neither to the business nor to staff. Staff copy the link and send it from their own mailbox. The page tells the business so in general words.

## Who answers

| Request | Who sees it and answers | What a yes does |
|---|---|---|
| Sell in this shop | Whoever looks after its sellers (`sellers.manage`), also where the platform checks sellers: a yes only invites | The same as "Make a link" under Sellers. When the store takes nobody, or has no commission or terms, it says so and the request goes on waiting |
| Open a store of its own | Only the platform's owner, from every shop in one list | Makes the company under Brands, active and approved to open shops, and then the same link as under Open a new shop |

- **A company of the same name** has to be looked at first: the owner says whether it is the same one. Pressing twice never makes two companies.
- **In a country where nobody can be paid** (`moneyThere` in `dashboard/src/opening.ts`) there is no yes to a store of its own. The request can wait.
- **A yes can't become a no,** because the link may be out. Withdraw a seller's invitation under Sellers, or stop the company under Brands. A no can still become a yes.
- **A lost link:** "Make a new link". For a store of its own the older one stops working then.
- **If the dashboard's registration at AccessLobby lets in only approved people,** staff approve the person there too. Otherwise the link ends at a closed door. INFERRED: which way the registration will be isn't settled.

The history says who answered, by the request's number and never by its name or address. Opening a request is written down as well.

## Against floods and junk

| What | How |
|---|---|
| Programs that send the form without opening it | The form carries a mark that only this shop can make. Without it, sooner than 3 seconds or later than a day, the page comes back with what was typed |
| Programs that fill in every box | One box that no person sees. Whoever fills it in reads "We have your request", and nothing is kept |
| The same form many times | One request, by the number in its mark |
| One visitor | 10 a day for each internet address, over all copies of the shop ([whom it counts](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts)) |
| One email address | 3 a day in each shop |
| A whole shop | 60 a day, and at most 300 that wait. Beyond that the page asks to come back tomorrow. Other shops don't notice |
| Advertising | No web address and no mark-up in any box. Search engines are asked not to list the page |

Somebody who really wants to can fill one shop's day. Then switch the page off for a while: nothing else in the shop depends on it.

## How long it is kept

90 days when nobody answers, and 30 days after an answer. Then the back end deletes it, looking once an hour. Staff can delete it earlier, and [one person's data](ONE-PERSONS-DATA.md) finds and erases it by the email address. INFERRED: these numbers are ours, and no lawyer has looked at them.

## Where it is

| Part | Files |
|---|---|
| The page in the shop | `src/lib/joining.ts`, `src/text/joining.ts` |
| What both sides say to each other | `src/settings/joining.ts`, at `POST SETTINGS_URL/joining` |
| The dashboard: `/admin/joining` | `dashboard/src/joining.ts`, `dashboard/src/components/joining.tsx` |
| The back end's area `joining` | `backend/src/joining/`, `backend/migrations/joining/` |

## Switching it on

1. [The parts before it](../runbooks/SWITCHING-ON.md): `sellers` for selling in a shop, `opening` for stores of their own.
2. Add the word `joining` to the dashboard's `BACKEND_PARTS`. Now the dashboard has the page Asking to join, and still no shop has one.
3. The platform's owner opens Asking to join, chooses the shop and ticks what businesses may ask there. Selling can be ticked only in a shop with several sellers.
4. Put "Sell with us" into a menu of the shop, or give people the address. Nothing leads there by itself. Take it out of the menu before you switch the page off.

**To go back:** untick both, and the page is gone within about a minute. Or take the word out.

**Before it is open to real businesses:** the owner's yes, because strangers' addresses are then kept; a privacy page in the shop that names it; somebody who reads the list; and a French speaker for the French words.

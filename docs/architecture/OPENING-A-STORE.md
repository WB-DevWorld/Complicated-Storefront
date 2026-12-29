# How a business opens a store without us

An approved business chooses a name and a plan and adds an account. The back end makes everything the store needs in Medusa, and the business publishes it. Nobody of the platform has to do anything after the approval. The area `opening` in `backend/` leads it, and the dashboard has the pages. Code: `backend/src/opening/`, `backend/migrations/opening/`, `dashboard/src/opening.ts`, `dashboard/src/components/opening.tsx`.

**State, 28 December 2026: built, switched off, and on no server.** VERIFIED by `backend/tests/opening.test.ts`, with a pretend Medusa, and with a real 2.24.3 on one computer, and by `dashboard/tests/opening.test.ts`, which walks from the invitation to a public shop in a browser. Paystack was a pretend one every time.

## The way

| Step | What happens | Where |
|---|---|---|
| 1. Begin | The store, its own seller place and its plan are kept together or not at all | `POST /opening/begin` |
| 2. Made in Medusa, within seconds | A sales channel, then a publishable key that opens only this channel, and a stock place | [The engine](BACK-END.md#how-something-is-made-in-medusa) |
| 3. Account | The business says [where its money goes](RECEIVING-ACCOUNTS.md) | `POST /receiving/…` |
| 4. Open | Only when all of it is there | `POST /opening/open` |

`POST /opening/state` says how far a store is: what is made, and in `missing` why nobody can pay: `plan`, `account`, `look`, `stopped` or `currency`. `connection` gives the dashboard's server the key and the channel.

### Who may

The back end decides, by the number of the person who is signed in ([rights](BACK-END.md#who-may-do-what)). The dashboard looks first, so that nobody is shown a button that would be refused. VERIFIED by `backend/tests/own-store.test.ts`.

| What | Who |
|---|---|
| Begin a store | A person the business named as an opener (`opening.openers`), and the platform's owner. The dashboard names them all whenever it speaks of the brand, from its field "Who opens its shops" |
| Open and pause it, fetch its key | `store.open` at the store |
| See and choose [the plan](PLANS.md) | `plan.see` and `plan.change` at the store |
| See and change [the account](RECEIVING-ACCOUNTS.md) | `account.see` and `account.change` at the place that is paid |
| Write plans and rates, allow or stop an account, settle a month, ask Medusa again, see what waits | The platform's owner only |

Four addresses take no person, because the dashboard's server asks them for itself: `opening/business`, `opening/find`, `opening/state` and `plans/limits`. They say no price, account or key. Above each stands why. **Don't add one of another kind beside them.**

## In the dashboard

| Who | Page | What they do |
|---|---|---|
| Platform owner | Plans (`/admin/plans`) | Writes the plans and offers them. Sees the accounts and stores that wait for a look |
| Platform owner | Asking to join | Says yes to a company that [asked for a store](ASKING-TO-JOIN.md). That does the next two lines in one step |
| Platform owner | Brands | Approves a company: Active, "May open its own shops", and its country |
| Platform owner | Open a new shop (`/admin/open`) | Makes a link for the person who opens the company's shops. It works once, for seven days |
| That person | Open a new shop | Name, short name, [who sells in it](#a-marketplace), plan. They own every shop they open |
| | [Set up and publish](SETTING-UP-A-SHOP.md) | The look, the texts, and "Address and money", which says what is missing |
| The shop's owner | Money and plan (`/admin/money`) | Adds an account, sees the name on it, says yes. Changes the account or the plan |
| The shop's owner | Products (`/business/<store>/products`) | Writes the shop's [products](OFFERS.md). The set-up leads there with "Add your first products", once `registry` and `catalogue` are in `BACKEND_PARTS`, and ticks it when customers find one |
| The shop's owner | Deliveries (`/admin/delivery`) | Says how goods reach the customers, in which regions, what it costs, from when it is free, the hour to order by and the days without delivery. Switches a way off and on. The rules are in [Deliveries](DELIVERIES.md#the-ways-of-delivery-that-a-seller-offers) |
| The shop's owner | Set up and publish | Publishes it the first time. The store in the back end opens in the same step |

- **The key goes from Medusa to the shop's locked keys by itself**, while somebody has one of these pages open. Nobody sees it.
- **Countries and ways to pay** of a new shop come from the platform's own shop named in `OPENING_LIKE`, for the company's country only. The business can't change them.
- **Trying to publish changes nothing.** The back end hears of it only when the shop really becomes public.
- **Customers order as guests.** A shop opened this way has no customer sign-in, and neither the steps nor the plans promise one. Leave its field for the door empty.
- **Shops that the platform owner made** go on as before. These pages say so.

## A marketplace

The page asks "Who sells in it?" as soon as one offered plan is also for marketplaces ([plans](PLANS.md)). Without such a plan nobody sees the question, and every new store has one seller.

- **"Other businesses too"** makes the store a marketplace in the registry, in Medusa's channel (`core.kind`) and in the shop's record (`marketplace`), all in one step. Then customers see whose each product is.
- **It takes no sellers yet.** The platform owner opens it to them under [Sellers](SELLERS.md), Terms and settings. Each seller is checked before they sell.
- **Later nobody of the store can change what it is.** The same short name again gives the store that is there, as it is.

## Switching it on

The dashboard needs all of these, or the pages stay away: `opening` in `BACKEND_PARTS`, the back end's address and key, `VAULT_KEY`, and `PLATFORM_DOMAIN`. `OPENING_LIKE` is the short name of a shop that sells in the company's country; without it a new shop has no country and no way to pay until the platform owner adds them. The back end needs Medusa's admin key and `RECEIVING_KEY`. Then write one plan and offer it. The page Deliveries comes with `delivery` beside `opening` in `BACKEND_PARTS`.

## Rules

- **Only an active business opens a store**, and at most five by itself (`OPENING_STORES`). The platform can make more for it in the registry.
- **A short name** has 2 to 40 small letters, digits and single lines, because it becomes part of an address. Names such as `admin` and `pay` are the platform's.
- **Whoever opens a store becomes its owner** in [the registry](BACK-END.md#businesses-stores-and-seller-places), of this store only. The dashboard keeps its own list of who works in a shop. Taking somebody out there doesn't take them out of the registry yet, so do both. An owner who was added only in the dashboard can't change the account, the plan or deliveries, or publish the shop the first time. The page tells them so: whoever opened the shop makes them an owner on the page `/business` too.
- **Asking twice makes nothing twice.** The same short name of the same business gives the store that is there.
- **Nobody can pay in a store that isn't open.** Whenever the account, the plan, or the right to sell changes, the back end tells Medusa's sales channel who is paid and what the platform takes. When one of them is missing, it takes the account away. So a suspended business stops selling without anybody touching its store.
- **A payment in a single-brand store never waits for the back end.** Medusa reads what stands in its own channel, under `core`: `receiving`, `percent`, `fixed`, `currency`, `label` (the store's short name, which marks its payments at Paystack) and `returnTo`.
- **`returnTo` is the address the store opened with**, and stays. When the shop moves to its own domain, the first address sends people on. When that domain stops working, the first address is where the shop goes back to.
- **Medusa away:** the work waits and goes on by itself. **Medusa refuses:** the platform sees the store and the reason under `POST /opening/stuck`; `again` goes on from there.

## Who gets the money is signed

Everybody with an admin key or login at Medusa can change a sales channel, and so could send a store's money elsewhere. So the engine signs `core` with a key that only the back end has (`CORE_SIGN_KEY`, Ed25519), and Medusa takes a payment only when the signature is right. Code: `backend/src/engine/kinds/core.ts`; Medusa's half is `paystack-core.ts` in [its own repository](https://github.com/WB-DevWorld/CETECH_Medusa/pull/113).

- **Signed are** the channel's own id, every part of `core`, and a `version` that grows with every change. So Medusa refuses a `core` that was changed by hand, one copied from another store, and an older one written back, such as one with an account the store has left.
- **A new channel is written twice,** because its id is part of what is signed. In between nobody can pay there.
- **Without `CORE_SIGN_KEY`** `core` is written without a signature, and Medusa takes no payment in these stores. A wrong key stops the start.
- **Setting it up:** `pnpm sign-key` in `backend/` shows a new pair once. The owner types the private half as the back end's `CORE_SIGN_KEY` (server and worker) and gives the public half to Medusa's `CORE_PUBLIC_KEYS`. Then `pnpm sign-again` has the worker write every store again.
- **Changing it:** first add the new public half at Medusa beside the old one, then change the private one here and run `pnpm sign-again`, and then take the old public half out at Medusa. Nobody notices.
- Both sides test the same example, so that they build the same text.

## Not there yet

- **Medusa's payment code must read the channel.** It is built in [their pull request 113](https://github.com/WB-DevWorld/CETECH_Medusa/pull/113), not merged yet. Until it is on a server, the account, the return address and the name there have no effect.
- **A way of delivery needs the store's first product,** which its people add under [Products](OFFERS.md#from-draft-to-shop). Until then it waits, and it goes to Medusa by itself afterwards (tried on a real Medusa on 28 December 2026). A shop can be published without a way of delivery; the set-up says that customers can't order then.
- **Deliveries to other countries** than the company's own.
- **A real payment company.** On 28 December 2026 a marketplace opened through the page was walked on a real Medusa on one computer: two sellers joined, and one payment was divided between them, with signed `core`. Paystack was a pretend one, and no server was used.
- A real person at a real Paystack account.
- Medusa reads its own settings for some shops when it starts. Whether a new store sells without a restart isn't tried with our Medusa.

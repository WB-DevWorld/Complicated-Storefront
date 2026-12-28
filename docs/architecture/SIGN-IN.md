# Sign-in and accounts

**Built. On for the CETECH staging shop, off for every live shop.** A real sign-in passed on AccessLobby staging on 24 December 2026 at 12:31 UTC, with two test accounts and a stand-in Medusa (**VERIFIED**, [result](https://github.com/WB-DevWorld/Complicated-Storefront/pull/20)). It also passed in the hosted staging shop at 14:13 UTC. That shop names a customer key, so its accounts show orders and saved addresses. A signed-in order on staging Medusa passed at 19:31 UTC: manual Mobile Money, pickup, one saved address. It showed in the account, a second person couldn't open it, and it was marked cancelled when its time ran out. Not tested when this was written: a signed-in order paid through Paystack, and anything on production. Orders by signed-in customers are tested on CETECH Medusa's real code in the checks (`tests/real/account.test.ts`), with a pretend AccessLobby. Customers can always order as guests.

## How it fits together

- `src/auth/kit/` is AccessLobby's own kit, unchanged. `src/auth/service.ts` fits it to a shop: it gives the cookies the shop's name and keeps them to the shop's path.
- **Why:** the shop shares its host name with another website. The kit's cookies would reach that website too. The path is not a wall, because a browser treats both as one site. So nothing sensitive, such as a password or an email change, happens in the shop: that is on AccessLobby's website.
- A sign-in may take 30 minutes, as long as the link in AccessLobby's confirmation email works, because a new customer leaves to open that email. The shop's own note of the start lasts as long. The dashboard uses the same kit.
- The browser holds one encrypted cookie. AccessLobby is asked again when the person does something and 30 seconds have passed. When it can't be reached, the session holds for less than 90 seconds after the last good answer, then the page says "we can't check", never "signed out".
- A session lasts about 15 minutes. After that, a page of the account sends the person to AccessLobby and back, normally without a password. The basket stays.
- When a different person signs in on the same browser, or somebody signs out, the basket and the last order are removed from it.
- `session(shop)` in `src/auth/session.ts` says who is signed in. Use it only on pages that are never cached.
- Orders and addresses come from Medusa, as that customer: see [what Medusa needs](../plan/MEDUSA-CUSTOMER-SIGN-IN.md). `attachCustomer()` puts the customer on the basket, when the address is saved and again just before paying, and never stops an order.
- At checkout a guest is offered sign-in and can carry on without it. A signed-in customer gets their saved address filled in, can pick another, and can keep a new one. If any of that fails, checkout goes on without it.

## The account's pages

`src/auth/area.tsx` draws the frame of every page: a menu beside the page, or a row above it on a phone. `src/components/styles/account.css` styles all of it for every design, with class names that begin with `me`, because short names such as `part` and `names` already mean something in the designs. A design changes colours and spacing there through its tokens; `--me-now` is the colour of the menu's own page.

- **Overview.** The three latest orders, what was bought and can be bought again (with `buyAgain`), an address, and the ways to AccessLobby. Looking at it makes nobody a customer. Without Medusa it still opens and says what is missing.
- **An order's progress** has four steps, from Medusa's `fulfillment_status`. The shop never says "not sent yet": nobody tells it at once when an order leaves, so that could be untrue.
- **Addresses** can be added, changed and removed. The server checks that an address is this shop's own before it changes one.
- **Name, email, password and two-step sign-in** are changed at AccessLobby. A new name is written to Medusa's customer at the next use of the account (`keepName` in `src/auth/customer.ts`). A new email isn't yet: Medusa agreed to take it from the signed note after the opening.
- **A forgotten password** is AccessLobby's too: the sign-in page links to its `/recovery` page.

## Saved addresses belong to one brand

One person can be a customer of several shops on the same Medusa, with one customer record there. Medusa then holds all their addresses together. So the shop marks each address it saves with `metadata.storefront`, as it does orders, and `savedAddresses` in `src/lib/medusa.ts` reads all of them and gives back only this shop's. The account, the checkout and the form that removes one all go through it, so another brand's address can't be seen, picked or removed.

Addresses from before this mark show in every shop of the server's own file, where they were saved, and never in a shop that only the dashboard has. `tests/web/account.test.ts` shows it with a pretend Medusa. `tests/real/account.test.ts` has the same for the real code.

## Customers of other shops

One AccessLobby account works in every shop, and each shop decides what that means: [one account, many shops](CUSTOMERS-ACROSS-SHOPS.md).

## Addresses

`/account/sign-in`, `/account/callback`, `/account/sign-out` and `/account/signed-out` belong to the whole shop, because AccessLobby registers one of each. The pages are under a country, such as `/gh/en/account/orders`.

We don't register an address for AccessLobby's session-ending call. Our own check ends the session about as fast, and the call would need a list that all our servers share.

## The door, for shops on any domain

**Built, switched off everywhere (28 December 2026).** AccessLobby must agree first. [Why, and what else we looked at](../decisions/sign-in-door.md).

A shop can have a registration of its own at AccessLobby, or share the platform's: `"signIn": { "door": true }`. Then its customers go this way, whatever the shop's web domain:

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Shop
  participant D as Door
  participant A as AccessLobby
  B->>S: Sign in
  S-->>B: A signed question. The browser keeps one half of a secret
  B->>D: The question, with the other half's mark
  D-->>B: On to AccessLobby
  B->>A: Password, or already known
  A-->>B: Back to the door's one address
  B->>D: The finished sign-in
  D-->>B: A pass for this shop and this browser
  B->>S: The pass. The shop puts it in its own cookie
```

- **The question** is signed, works for 5 minutes and names the shop. The door sends people only to the address in that shop's record, never to one from a link.
- **The pass** works for 2 minutes, in one shop, and only with the half that the browser kept. A copied link, another shop or a second use gets "please sign in again". It is encrypted: the address shows no name, email or number.
- **The door remembers nobody.** Its cookie is for a sign-in that is under way, one for each tab, at most four. Each shop holds a sign-in of its own, marked with the shop's id, so a cookie carried to another shop opens nothing.
- **The shop's own rules stay the shop's** ([customers of other shops](CUSTOMERS-ACROSS-SHOPS.md)). Who must type the password again, who may join and what they may do is decided at the shop, as before.
- **Signing out** of one shop leaves the others signed in. "Sign out everywhere" goes to AccessLobby, which returns to the door, and the door to the shop. As with a registration of its own, signing out of one shop removes the cookie there; a copy of that cookie would work until AccessLobby ends the sign-in, about 15 minutes at most.
- **Without the door's settings** a server that has such a shop in its file doesn't start, and refuses such a record from the dashboard, with the reason. The shop then keeps what it had.

**Switching it on**, once AccessLobby has agreed:

1. Register the door as one app at AccessLobby: `<address>/callback` as the return address, `<address>/signed-out` for signing out.
2. Point its host name at the shop's server. The address may have a path, on a host name that a shop uses too; the door then answers for its three addresses only.
3. Type `SIGN_IN_DOOR` in the shop's Environment tab, on one line: `{"address":"https://…","issuer":"…","api":"…","website":"…","clientId":"…"}`. If a key was registered, its private half goes in `SIGN_IN_DOOR_KEY`.
4. Tick "Customers sign in at the platform's own door" in the dashboard, under Connections of the shop, or put `"signIn": { "door": true }` in the server's file.

Only for shops that run on our server. The code is `src/auth/door.ts` and `src/lib/door.ts`.

## Switching it on for a shop

Add this to the shop's record, with the values from its registration:

```json
"signIn": { "issuer": "…", "api": "…", "website": "…", "clientId": "…" }
```

- `organizations: true` shows the business a person chose to share. **Leave it off on AccessLobby's production until it has memberships v0.3**: before that, every sign-in would fail.
- `medusa.customerKeyEnv` switches on order history and saved addresses. Only after Medusa has the provider.
- The customer key is made on the server that uses it, and only its public half leaves. This prints the private key on one line for the settings page, then the public half for Medusa:

  ```sh
  node -e 'const k=require("crypto").generateKeyPairSync("ec",{namedCurve:"P-256"});console.log("private: "+k.privateKey.export({type:"pkcs8",format:"der"}).toString("base64"));console.log("public:  "+JSON.stringify({cetech:k.publicKey.export({format:"jwk"})}))'
  ```

**In two steps, because only the second needs the server:**

1. Add `signIn`. No server setting is needed. People can sign in and out, and the account has no orders or saved addresses yet.
2. Add order history, in this order. `customerKeyEnv` makes a release ask for that variable, and refuse to start without it.
   1. In a terminal inside the running shop's container, run the command above.
   2. Type the private line's value into the service's Environment tab, as `CETECH_CUSTOMER_KEY` for that shop, and save. Nothing uses it yet.
   3. Give Medusa's team the public line, and wait until they say it is live. It is no secret. Medusa holds one key for each shop, so a test that used an older key stops working.
   4. Merge the change that adds `customerKeyEnv`.

- To switch sign-in off, remove `signIn` and restart. Orders are not touched.

## Customers of an earlier shop

`earlierShop` in the shop's record holds the address of the old shop's account page, and of its page for tracking an order. With it, the sign-in page says that the old password won't work here, and the account pages link to the old orders. Nothing is copied, and nobody is matched by email. Remove it when the old shop's account pages close. Only the server's file sets it, never the dashboard, because customers type a password there.

## A guest's order in a later account

With `"keepOrders": true` in the shop's record, the page after a guest's order and the order's private link offer an account, with that order in it. It needs sign-in, `customerKeyEnv`, and Medusa's call `POST /store/order-claims` ([its issue 89](https://github.com/WB-DevWorld/CETECH_Medusa/issues/89)). Off by default. Only the server's file sets it. The code is `src/auth/keep-order.tsx`.

An account shows an order's address and phone number, and the private link hides them. So the link alone is never enough. The shop signs for an order only after one of these:

| Proof | What the person does | Medusa checks too |
|---|---|---|
| This browser made the order in the last 55 minutes, and the confirmed AccessLobby email is the order's | Presses one button | At most 60 minutes since the order |
| This browser made it in the last 55 minutes, with another email in the account | Types the phone number of the order | At most 60 minutes since the order |
| Later or on another device: the confirmed AccessLobby email is the order's | Types the phone number of the order | The email is the order's |

- The phone number is there for a mistyped email at the checkout. Then a stranger has the link and that email address, but not the number. It is also there for a shared phone or an internet café, where somebody else signs in after the guest (AccessLobby asked for this, [issue 397](https://github.com/WB-DevWorld/AccessLobby/issues/397)). The button names the account for the same reason.
- Five tries with a phone number for each order and hour, in each copy of the shop (a new release starts the count again). Only somebody with one of the other proofs uses them up.
- Every refusal reads the same, so nobody learns whose order it is. An order that is in an account stays there.
- Medusa changes only whose order it is. Its email, price, payment and address stay.
- A shop with rules for customers of other shops asks its question first.

**Not switched on anywhere.** Medusa's half is built and tested there, but not on staging on 26 December 2026. Before switching it on: Medusa says so on the issue, `keepOrders` goes in the staging shop's record, and one real order is taken into a new account.


## Finding a guest's order again

With `"findOrders": true` in the shop's record, a guest who lost the private link types the order number and the phone number given at the checkout, at `…/order/find`. The help page and a link that opens nothing lead there. The customer gets the order's private link, which hides the address and the phone number. Off by default. Only the server's file sets it. The code is `src/auth/find-order.ts`.

- It needs `medusa.customerKeyEnv`, but no sign-in. Our server signs a note (`aud` `medusa-order-lookup`), and Medusa's `POST /store/orders/lookup` compares the two ([its issue 76](https://github.com/WB-DevWorld/CETECH_Medusa/issues/76)). Without the note anybody could ask from a browser.
- A wrong number, a wrong phone, another shop's order and one older than half a year give the same answer.
- Medusa stops an order number after 5 wrong tries in an hour, and the whole shop after 100. So that one visitor can't use up the shop's 100, ours stops an internet address after 10 wrong tries in an hour, in each copy of the shop. That needs the visitor's address (`edgeKeyEnv`, or `ADDRESS_FROM=router`). Finding an order costs no try, because many phones share one address.
- What was typed stays in the visitor's own browser, encrypted, for ten minutes. It is never in the page's address or a log.

**Switching both on:** Medusa's `SHOP_SIGN_IN_KEYS` holds the shop's public key. For `keepOrders` it also names the shop's sales channels, as `"channels": ["sc_..."]` beside the key; without them that call answers 503. Then set the two words in the shop's record. Tested with Medusa's January code (`c72c2a7`) on a machine of our own; not yet on staging.

## Asking for trade prices

`tradeRequests` in the shop's record names two variables: the address of the ERPNext server, and a key there that can do nothing but receive these requests (`key:secret`). With it, and with customers switched on, the account page offers a form for a business. The shop's server passes the request to the Bridge, which makes a Lead for the sales team. They decide in ERPNext; the shop decides nothing.

- The customer's Medusa ID and email come from the sign-in, never from the form. An email its owner has not confirmed sends nothing.
- Anything but `received: true` counts as not sent. The page then says so and keeps what was typed, in memory, for 15 minutes. Trying again uses the same request number, so ERPNext makes no second Lead.
- No documents yet. Only the server's file sets it, never the dashboard. No real shop has it until the Bridge's side is on staging and one request has arrived there.

### Kept by the back end

**Built 28 December 2026, off everywhere, and tried only with made-up requests and a pretend Bridge.** Without it, a request that can't reach ERPNext is lost unless the customer tries again. With it, the shop gives the request to the dashboard's door for shops, `/trade`, and [the back end](BACK-END.md) writes it down before anybody says yes (`backend/src/service/trade.ts`). Then it passes the request on by itself.

- **No sign-in is needed later.** The Bridge asks for the shop's own login and takes the customer's Medusa ID and confirmed email as facts from the shop's server. So the back end can send it after the customer has left. It keeps no token.
- **One number.** The form's `request_id` is the key at every step. Sent twice, by the shop or by the back end, ERPNext has it once. **Both have to use the same login for a shop:** the Bridge refuses a number that came from another store.
- **It tries 16 times over about a day and a half,** first after 30 seconds, then with growing pauses. When ERPNext refuses the request itself, it stops after three tries. Then it waits for a person, and the log says `trade_request_stopped`.
- **The customer's page asks anew each time it is opened:** being passed on, tried again, waiting for one of us, or with the sales team and its reference. When nobody can tell, it says that.
- **When the dashboard or the back end doesn't answer,** or has no login for the shop, the shop sends the request itself, as before.
- **Staff who answer customers see it** under "Customers' questions": the number, how far it is, and ERPNext's reason. The list names nobody. Opening one stands in the history. They can send it again, and the shop's owner can delete it.
- **It is kept until the shop's owner deletes it,** like other requests. Deleting it here leaves the Lead in ERPNext, where a person erases it. Delete it here first: a request that still waits would make a new Lead.

**Switch on,** in this order, once the back end runs: `ERPNEXT_URL` and `TRADE_LOGINS` on the back end (`<shop>=<key>:<secret>`, the value the shop's server has in the variable that `keyEnv` names), `trade` in `BACKEND_PARTS` on the dashboard, and `"keep": true` in `tradeRequests` in the server's file. The shop must be published in that dashboard. **Go back:** take `keep` out again. What was kept is still passed on.

## Testing a real sign-in

`tests/live/shared.mjs` takes one account through three shops, on this computer or on staging, or with `door` through the platform's door on three domains ([what it proves](CUSTOMERS-ACROSS-SHOPS.md)). `tests/live/sign-in.mjs` tries one shop: it runs the built app and a browser on one computer and signs in on a real AccessLobby. It needs the shop's registration and a test account. It doesn't need a server or an address record, because AccessLobby proves who owns the address with a DNS TXT record. It runs by hand, never in the checks. Orders on the real staging Medusa can't be tested from a cloud container that has a saved network key for Medusa's address, because the customer's token doesn't arrive ([the lesson](../../LESSONS_LEARNED.md#a-saved-key-in-the-test-environment-took-away-another-key)). Use `"hosted": true` instead.

After sign-in is switched on in a hosted shop, run it again with `"hosted": true` in its settings. Then it only opens a browser and visits that shop, so the real server, Cloudflare and the shop's own Medusa are tested too.

## Not built

Buying limits and approvals inside a business: they need rules in ERPNext and Medusa first. A "delete my account" button. The two-step sign-in reminder, because the kit doesn't pass on how the person signed in.

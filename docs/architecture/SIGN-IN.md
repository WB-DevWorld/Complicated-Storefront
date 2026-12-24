# Sign-in and accounts

**Built, and off for every real shop.** A real AccessLobby sign-in has not been tested. Customers can always order as guests.

## How it fits together

- `src/auth/kit/` is AccessLobby's own kit, unchanged. `src/auth/service.ts` fits it to a shop: it gives the cookies the shop's name and keeps them to the shop's path.
- **Why:** the shop shares its host name with another website. The kit's cookies would reach that website too. The path is not a wall, because a browser treats both as one site. So nothing sensitive, such as a password or an email change, happens in the shop: that is on AccessLobby's website.
- The browser holds one encrypted cookie. AccessLobby is asked again when the person does something and 30 seconds have passed. When it can't be reached, the session holds for less than 90 seconds after the last good answer, then the page says "we can't check", never "signed out".
- A session lasts about 15 minutes. After that, a page of the account sends the person to AccessLobby and back, normally without a password. The basket stays.
- When a different person signs in on the same browser, or somebody signs out, the basket and the last order are removed from it.
- `session(shop)` in `src/auth/session.ts` says who is signed in. Use it only on pages that are never cached.
- Orders and addresses come from Medusa, as that customer: see [what Medusa needs](../plan/MEDUSA-CUSTOMER-SIGN-IN.md). `attachCustomer()` puts the customer on the basket and never stops an order.

## Addresses

`/account/sign-in`, `/account/callback`, `/account/sign-out` and `/account/signed-out` belong to the whole shop, because AccessLobby registers one of each. The pages are under a country, such as `/gh/en/account/orders`.

We don't register an address for AccessLobby's session-ending call. Our own check ends the session about as fast, and the call would need a list that all our servers share.

## Switching it on for a shop

Add this to the shop's record, with the values from its registration:

```json
"signIn": { "issuer": "…", "api": "…", "website": "…", "clientId": "…" }
```

- `organizations: true` shows the business a person chose to share. **Leave it off on AccessLobby's production until it has memberships v0.3**: before that, every sign-in would fail.
- `medusa.customerKeyEnv` switches on order history and saved addresses. Only after Medusa has the provider.
- To switch sign-in off, remove `signIn` and restart. Orders are not touched.

## Testing a real sign-in

`tests/live/sign-in.mjs` runs the built app and a browser on one computer and signs in on a real AccessLobby. It needs the shop's registration and a test account. It doesn't need a server or an address record, because AccessLobby proves who owns the address with a DNS TXT record. It runs by hand, never in the checks.

## Not built

Business prices, buying limits and approvals: they need rules in ERPNext and Medusa first. Linking an order made as a guest to an account. A "delete my account" button. The two-step sign-in reminder, because the kit doesn't pass on how the person signed in.

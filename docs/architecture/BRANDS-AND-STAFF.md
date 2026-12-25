# Brands, their staff, and what each person may do

How several companies share one dashboard without seeing or changing each other's shops. Code: `dashboard/src/access.ts` (the rules), `brands.ts` (the company), `people.ts` (invitations), `history.ts`, `leaving.ts`. **VERIFIED** on 25 December 2026 by `dashboard/tests/brands.test.ts`, through the API and not only on screen. The dashboard is not online yet.

## Roles

A person has a role in each shop. One person can have different roles in different shops.

| | Platform owner | Brand owner | Publisher | Editor | Orders |
|---|---|---|---|---|---|
| Look at a shop, its pages and versions | All | Yes | Yes | Yes | No |
| Save drafts | All | Yes | Yes | Yes | No |
| Publish look, words, pages, search texts | All | Yes | Yes | No | No |
| Publish a shop the first time | Yes | No | No | No | No |
| Invite and remove people | All | Yes | No | No | No |
| Add, choose and remove the shop's [domains](DOMAINS.md) | All | Yes | Look only | Look only | No |
| Close the shop for now, and open it again | All | Yes | No | No | No |
| See [orders, customers and products](BRAND-ORDERS.md) | All | Yes | No | No | Yes |
| Read who did what | All | Yes | No | No | No |
| Download the shop's own data | All | Yes | No | No | No |
| Typed addresses, countries, payments, connections, keys | Yes | No | No | No | No |

"Yes" means in the shops where the person has that role. To everybody else those shops, and what belongs to them, answer as if they didn't exist.

## A brand

A brand is the company behind one or more shops. The platform owner makes it under Brands and chooses it in the shop's form. A shop without a brand works as before.

| Status | What happens |
|---|---|
| Being set up, Active | Nothing special |
| Suspended | Its shops are closed to customers within about 15 seconds. Its people can look at everything and change nothing |
| Closed | The same. The brand has left. Nothing is deleted |

Choosing Active again undoes it. A brand's contact details can be changed by somebody who runs **every** shop of that brand.

## Inviting somebody

1. Under People and shops, choose a role and the shops. The link shows once and works for seven days, for one person.
2. The person opens it and signs in with AccessLobby. The page says who invited them, to what.
3. They accept. The history of each shop says so.

- The database keeps only the link's fingerprint. The secret part comes after `#`, which browsers don't send to a server by themselves.
- An invitation dies when the person who made it no longer runs those shops.
- A shop's last brand owner can't be removed by another brand owner. The platform owner can.
- If the AccessLobby registration admits only approved people, a new person needs that approval too.

## Closing a shop for now

The switch is in the shop's own form. It takes effect at the shop's next question and doesn't publish anybody's draft. Customers find a short page that says the shop is closed; the pages of orders already made stay open. Orders stay readable here.

A closed shop answers with status 503. **Before the shop that [the alarm](../runbooks/HOSTING.md#the-alarm) watches is closed on purpose, switch the alarm off,** or it rings a phone.

## History

Publishing, closing, domains, staff, invitations, downloads, and each look at customers' details write a line. No rule lets anybody change or delete one. A brand owner reads the lines of their own shops. A line never holds a customer's name, a key or a link that opens something.

## A brand that leaves

"Download the shop's own data" gives one file: settings, pages, articles, reviews, numbers, history, staff names and the addresses of pictures. Keys and names of keys are taken out. Orders have their own download, and customers' accounts and products are Medusa's.

## Limits

- Customer accounts are AccessLobby's, and Medusa keeps one customer record for a person across shops. A shop shows only its own orders and [its own saved addresses](SIGN-IN.md#saved-addresses-belong-to-one-brand). Each shop has [its own rules](CUSTOMERS-ACROSS-SHOPS.md) for customers of other shops.
- Medusa's admin has no roles for brands, so no brand gets a login there.
- Brands of outside companies wait for Medusa's team: [known issues](../plan/KNOWN-ISSUES.md).

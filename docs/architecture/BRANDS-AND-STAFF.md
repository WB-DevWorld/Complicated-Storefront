# Brands, their staff, and what each person may do

How several companies share one dashboard without seeing or changing each other's shops. Code: `dashboard/src/permissions.ts` (the words), `rights.ts` (who has what), `access.ts` (the rules), `roles.ts`, `brands.ts` (the company), `people.ts` (invitations), `history.ts`, `activity.ts` (searching it), `leaving.ts`. **VERIFIED** on 25 December 2026 by `dashboard/tests/roles.test.ts` and `brands.test.ts`, through the API and not only on screen. The dashboard runs on staging since 26 December 2026, and in no production.

## Permissions

*This page is about the dashboard's own staff. Who may do what for a business, a marketplace store or a seller's place is kept by [the back end](BACK-END.md#who-may-do-what), with pages of its own.*

A person has permissions **in a shop**, and none anywhere else. Being an administrator of one shop gives nothing in the next one. Only a platform owner may work in every shop.

There are many permissions, such as `content.publish` or `orders.see`. The list, in the words that staff read, is `dashboard/src/permissions.ts`. The server asks for a permission and never for a role, except for the owner. `sellers.manage` and `sellers.judge` show only in a [marketplace](SELLERS.md). Rules to know:

- `<area>.publish` brings `<area>.edit` along. Amounts and the download bring the orders along. Making roles brings looking after staff along.
- Each part of the shop's form has its own area: look, words, trust and the home page are `shop`, the links in the menu and footer are `menus`, and so are the documents under Menus, "Search engines" is `search`. Pages, articles and topics are `content`. A topic has no draft, so it takes `content.publish`. What somebody sends for a part that isn't theirs is left as it was.
- A draft of the shop holds everybody's changes. Whoever publishes it needs the permission for **every** part that changes (`check` in `publish.ts`), so nobody makes a colleague's unfinished work public.
- Without `money.see`, no amount leaves the server: not in the list, an order, the counts or the first page.
- Permissions are read from the database at each request. A change counts for the very next click.

**Never a permission of a shop, whatever its role says:** typed addresses, countries, payments, connections, keys, brands and other shops. Those are the platform owner's. So is opening a shop for the first time, unless a company [opened it by itself](OPENING-A-STORE.md): then the shop's owner publishes it, and says where its money goes.

## Roles

| Ready-made role | May |
|---|---|
| Store owner | Everything in the shop. Only an owner makes, changes or removes an owner. The role can't be changed |
| Store administrator | Everything, except over the owners |
| Store manager | Look, content, menus, search, reviews, referral partners, closing, orders with download, numbers, history. Not approving what partners earned, people, roles, domains, the rules for customers of other shops or the shop's data |
| Product manager | Products, [what customers ask for](ASKED-FOR.md) without their names, drafts of content, reviews, numbers |
| Order manager, Customer support | Answer [customers' questions](CUSTOMER-SUPPORT.md#the-list-in-the-dashboard); see orders with amounts, customers, products. The order manager also says how far buying [what customers ask for](ASKED-FOR.md) is |
| Content editor | Drafts of pages and articles |
| Marketing manager | Publishes content, menus and search words; reviews, referral partners, numbers |
| Fulfilment staff | Orders and stock. No amounts and no list of customers |
| Publisher, Draft editor | Everything customers read: public, or as drafts only. The two roles from before there were permissions |

Under People and shops, whoever has "Make and change roles" can make a new role, change a ready-made one **for their shop**, and go back to the ready-made one. A role belongs to one shop and means nothing in another, even if the database itself were to name it there. Somebody can have several roles in a shop; what they may do adds up.

**A role can build on another.** A shop's own role can name one below it, ready-made or its own. It may do whatever that one may, plus what is ticked on top. It is worked out at each request, so a change to the role below counts in every role above it at once, and the history names those roles. Circles are refused, and a role that others build on can't be deleted. Nobody inherits anything from another shop, on purpose: being an administrator of one shop must give nothing in the next, also when both belong to one brand.

**Nobody gives more than they have.** Making or changing a role, inviting, changing somebody's role, switching them off and removing them all need every permission involved. Nobody changes their own access.

**A last day.** Access can end by itself: choose a last day in the invitation or on the person's page. The whole of that day still counts, in UTC. Afterwards the person is shown as "Ended" and has nothing in that shop, until somebody gives a later day or none. An owner has no last day. Somebody whose own work ends can't give anybody theirs for longer.

**Switched off:** the person keeps their roles and can do nothing in that shop until somebody switches them on again. An invitation can't bring them back. A shop's last owner can't be switched off or removed by a colleague.

Adding a permission: one line in `PERMISSIONS`, in the same change as the code that asks for it, and one line in `dashboard/tests/roles.test.ts`, which tries it for every role in two shops. No database step.

A new collection that belongs to a shop gets one line in `dashboard/tests/isolation.test.ts`, which fails until it has one. That test makes three shops with something of every kind, and lets each owner try to read, change, copy, plant and delete everything of the other two, over the API.

**Not here yet.** Changing products, and packing, cancelling or paying back an order, are done in the PIM, ERPNext and Medusa. Medusa's admin knows no shops, so nobody of a brand gets a login there. There is no permission for these, because nothing here would do it: [M17](../plan/REQUESTS-TO-TEAMS.md).

## The pages

"People and shops" has four parts: who works here, roles, who did what, and closing and data. Each person and each role has a page of its own. A person's page shows everything they may do and which role gives it, and says what a change of role would add and take away before it is saved. "Compare them" shows all roles side by side. "What you may do" is for everybody: their own access in each of their shops.

## A brand

A brand is the company behind one or more shops. The platform owner makes it under Brands and chooses it in the shop's form. A shop without a brand works as before.

With "May open its own shops" and a country, an active brand [opens shops by itself](OPENING-A-STORE.md). The platform owner invites the person who does it. That person works in no shop until they open one, and then owns it. Only the platform owner gives and takes this right.

| Status | What happens |
|---|---|
| Being set up, Active | Nothing special |
| Suspended | Its shops are closed to customers within about 15 seconds. Its people can look at everything and change nothing |
| Closed | The same. The brand has left. Nothing is deleted |

Choosing Active again undoes it. A brand's contact details can be changed by an owner of **every** shop of that brand.

## Inviting somebody

1. Under People and shops, choose a role and the shops. The link shows once and works for seven days, for one person.
2. The person opens it and signs in with AccessLobby. The page says who invited them, to what.
3. They accept. The history of each shop says so.

- The database keeps only the link's fingerprint. The secret part comes after `#`, which browsers don't send to a server by themselves.
- An invitation dies when the person who made it could no longer give that role in those shops, as the role is then.
- A role that a shop made itself can be offered for that shop only.
- If the AccessLobby registration admits only approved people, a new person needs that approval too.

## Closing a shop for now

The switch is under People and shops. It takes effect at the shop's next question and doesn't publish anybody's draft. Customers find a short page that says the shop is closed; the pages of orders already made stay open. Orders stay readable here.

A closed shop answers with status 503. **Before the shop that [the alarm](../runbooks/HOSTING.md#the-alarm) watches is closed on purpose, switch the alarm off,** or it rings a phone.

## History

Publishing, closing, domains, staff, roles, switching off, invitations, decisions about reviews, downloads, and each look at customers' details write a line. No rule lets anybody change or delete one. Whoever has "Read who did what" reads the lines of that shop under "Who did what", by kind, person, time and words, and can download them. The platform owner also has the list of every shop. Each line keeps the number of the person, so two people with one name stay apart; nobody but the platform owner can read it. Lines from before 25 December 2026 have no number and are found by the name. A line never holds a customer's name, a key or a link that opens something.

## A brand that leaves

"Download the shop's own data" gives one file: settings, pages, articles, reviews, numbers, history, staff names and the addresses of pictures. Keys and names of keys are taken out. Orders have their own download, and customers' accounts and products are Medusa's.

## Limits

- Customer accounts are AccessLobby's, and Medusa keeps one customer record for a person across shops. A shop shows only its own orders and [its own saved addresses](SIGN-IN.md#saved-addresses-belong-to-one-brand). Each shop has [its own rules](CUSTOMERS-ACROSS-SHOPS.md) for customers of other shops.
- Medusa's admin has no roles for brands, so no brand gets a login there.
- Brands of outside companies wait for Medusa's team: [known issues](../plan/KNOWN-ISSUES.md).

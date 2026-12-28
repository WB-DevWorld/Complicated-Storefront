# The project

| | |
|---|---|
| **Name** | Complicated-Storefront |
| **What it is** | One web shop that can be installed like an app (a PWA) and serves many brands. Each brand is a record, not a copy of the code |
| **Repository** | [WB-DevWorld/Complicated-Storefront](https://github.com/WB-DevWorld/Complicated-Storefront), public, no licence yet |
| **Started** | 23 December 2026, 22:33 Ghana time (UTC) |
| **First shop** | CETECH, planned at `cetechbpa.com/intl`, hosted at `intl.cetechbpa.com` |
| **State on 24 December 2026** | **Online on staging** since about 10:16, with real products (**VERIFIED** 10:18: `/healthz` and product pages answer). Not on production and not open to customers. Sign-in and Paystack's test payments are on for the staging shop only. Trade prices are switched off for every real shop |

## The problem and the aim

The owner's companies sell under several brands, and each new shop would have been a new website. The aim is what WordPress did for websites: an operator sets up a brand's address, look, words, countries and languages from a dashboard, and publishes it. No code change, and no separate installation.

**What success looks like**

1. A second, very different brand opens by settings only.
2. A customer in any country sees prices they understand, and can pay where the shop may sell.
3. Every paid basket becomes exactly one order, in the right company's books.
4. The shop is fast on an ordinary phone, works for people who can't use a mouse, and is found in search.

## Scope

| In | Out: another system owns it |
|---|---|
| Pages from the front page to the order | Prices, stock, tax and the books: ERPNext |
| Countries, languages (English and French), and "about" amounts in local money | Product names, texts, pictures: the PIM |
| A shop's address, look, pages and menus | Baskets, checkout, orders, payments: Medusa |
| Accounts pages for signed-in customers | Who a person is: AccessLobby |
| The operator dashboard | Delivery prices: Medusa today, the Delivery Engine later |
| Its own releases | The website at `cetechbpa.com`: WordPress |

The full table of who owns which fact is in [areas and owners](../architecture/AREAS-AND-OWNERS.md#which-system-owns-which-fact).

## Who uses it

| Person | Needs | Served by |
|---|---|---|
| A shopper on a phone | To find a product, trust its price, order | The shop |
| A business buyer | Quantity prices, many products at once, their own prices | Quantity prices, quick order, trade prices (off) |
| Shop staff, each with a role | To change words, pictures and pages, look first, publish | [The dashboard](../../dashboard/README.md) |
| The platform owner | To add shops, countries, payments and staff | The dashboard, and the server's settings |
| Search engines and AI assistants | Pages they can read and trust | [Search and AI answers](../architecture/SEARCH-AND-AI.md) |

## Who has a say

| Party | Part |
|---|---|
| The owner | Decides money, sign-in, production, anything customers see. Sets up servers and keys |
| The teams of ERPNext with the PIM and the Bridge, Medusa, AccessLobby, and the Delivery Engine | Own the systems around the shop. What we need from them is in [the requests](../plan/REQUESTS-TO-TEAMS.md) |
| Matlao | An earlier shop on the same Medusa. Nothing here may change it |
| Builders | Mostly AI agents, one for each area, working at the same time |

## What it depends on

- **Medusa** for every price, basket and order. Without it, the shop shows no products.
- **The Commerce Bridge** to fill Medusa from ERPNext and the PIM.
- **Paystack**, reached only through Medusa.
- **Cloudflare**, for DNS and the small program that puts the shop under `/intl`.
- **Dokploy**, the tool on the servers that runs the released images.
- **GitHub**, for code, checks, images and releases.
- **AccessLobby**, for sign-in. Guests can order without it.

## What limits it

- The shop shares a host name with another website ([why it matters](../../LESSONS_LEARNED.md#a-shop-that-shares-its-host-name-with-another-website)).
- Selling abroad needs a dollar price, a delivery price and a yes that the product may travel. Today only Ghana is close to that. [What is built and what is missing](../architecture/SELLING-ABROAD.md).
- The French words were written by a machine. A French speaker must read them before a French-speaking country can pay.
- One payment way, Paystack, which takes cedis only in Ghana.

## Where to go next

[History](HISTORY.md) · [Glossary](GLOSSARY.md) · [Architecture](../architecture/ARCHITECTURE.md) · [Decisions](../decisions/README.md) · [Roadmap](../plan/ROADMAP.md) · [Known issues](../plan/KNOWN-ISSUES.md)

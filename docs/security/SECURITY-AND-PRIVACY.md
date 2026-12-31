# Security and privacy

How the platform protects customers and the owner's companies, and which personal data it touches. **VERIFIED** against the code on 24 December 2026 at `ea10edc`. No outside tester has looked at it. To report a weakness: [SECURITY.md](../../SECURITY.md).

This page is public, so it describes protections and not the state of any running site.

## What we protect against

| Threat | Protection | Where |
|---|---|---|
| Paying for one thing and getting another, or paying with no order | Medusa checks the amount. A basket at payment never changes. Prices are looked up again before payment | `src/lib/settle.ts`, `tests/real/order.test.ts` |
| A faked return from payment | The return proves nothing; Medusa is asked | `src/app/s/[storefront]/payment/return/route.ts` |
| A customer sent to a false payment page | Only hosts in the shop's record are allowed, by the code and by the browser's policy | `src/proxy.ts` |
| Seeing another person's basket or order | Signed cookies for one shop, purpose and country. No page takes a basket's or an order's number from the address. A guest's private link is encrypted for one order in one shop, ends after half a year, and opens a page without name, address, phone or email | `src/lib/session.ts`, `src/lib/order-link.ts` |
| A link somebody made that acts for the person who opens it | A shared basket's link names products and quantities only, and is refused unless each part is well formed. Opening it changes nothing; the button is a form of the shop's own page | `src/lib/shared-basket.ts` |
| Scripts put into a page | A content security policy with a new nonce for each page. Staff's text is stored as parts, never as HTML | `src/proxy.ts`, `src/settings/content.ts` |
| Forms sent from another site | Refused unless they come from the shop's own address. SameSite cookies | `src/proxy.ts` |
| The page shown inside another site | Refused by two headers | `next.config.ts` |
| Going around the website in front | A secret header, compared in constant time | `src/proxy.ts` |
| Floods of forms | A limit for each visitor and shop, over all copies when they share a store, with or without a website in front | `src/lib/visitor-limits.ts`, [whom it counts](#whom-a-limit-counts) |
| Forms too large for memory, or never finished | Each request's stated length is checked before Next.js hears of it: 100,000 bytes for a form, the picture's limit where a customer sends one, 48 MB for all visitors together, of which pictures get 32 MB, 12 MB for one visitor (three pictures at once), 30 seconds for a form without a picture to arrive | `src/lib/bodies.ts` |
| One visitor using up a shop's daily messages | A daily limit for each visitor on help messages and wishes, below the shop's own | `src/lib/help.ts`, `src/lib/wanted.ts` |
| Junk from the page where [businesses ask to join](../architecture/ASKING-TO-JOIN.md#against-floods-and-junk) (off) | A mark that only the shop can make, limits for each visitor, address and shop, no web addresses | `src/lib/joining.ts`, `backend/src/joining/` |
| The same words sent twice opening somebody else's conversation | Each form carries a mark that chance made. The same form sent twice is one message; two people with the same words are two | `src/lib/requests.ts` |
| Floods of searches, suggestions and quick orders | The same, with a higher limit and counts of their own. No other page has a limit for each visitor | `src/lib/visitor-limits.ts` |
| Floods of pages from very many addresses | When there isn't time for everybody, baskets, checkouts and customers come first, and visitors without a cookie wait a few seconds | `src/lib/pressure.ts`, [what was measured](../runbooks/HOSTING.md#too-many-requests) |
| A brand's key read from the dashboard's database or a copy of the settings | Kept locked, for one shop and one name. The shop opens it in memory only | `src/lib/vault.ts` |
| One brand's record that names another brand's key | Refused | `src/lib/published.ts` |
| The picture resizer used by others, or to reach inside | Signed addresses, only for sites named in the record | `src/media/address.ts` |
| A stolen or careless staff account | Roles for each shop. Payment, sign-in and connections need the server's yes. Every change is a version with a name | `dashboard/src/access.ts`, [published settings](../architecture/PUBLISHED-SETTINGS.md) |
| A shop on somebody else's domain | A record in DNS that only the domain's owner can add, new for each shop, looked up again every hour | `dashboard/src/domains.ts`, [domains](../architecture/DOMAINS.md) |
| One brand seeing another's orders or customers | Brands get no login in Medusa. The dashboard asks for one sales channel and checks each order's channel and shop again; another brand's order answers like one that doesn't exist. Its key stays on the server | `dashboard/src/orders.ts`, [how](../architecture/BRAND-ORDERS.md) |
| A shop's key read or moved | The dashboard keeps it encrypted for one shop and one name, and no answer, list or log shows it. Only the platform owner can replace it | `src/lib/vault.ts`, `dashboard/src/keys.ts` |
| A preview of another brand's draft | Each preview link is made only after the person's rights for that shop are checked, whatever the browser sent | `dashboard/src/publish.ts` |
| A draft that points at another brand's picture or page | Refused when it is saved | `dashboard/src/same-shop.ts` |
| Harmful uploads | Pictures are drawn again. SVG is refused | `dashboard/src/pictures.ts` |
| Made-up reviews, or a review changed by staff | Medusa must say that the person bought it. Staff approve, and can't write one or change its words | `src/auth/bought.ts`, `dashboard/src/reviews.ts` |
| Somebody opens a dispute about, or rates a seller for, an order that isn't theirs | The shop reads the order with the customer's own rights, and the back end compares its email with Medusa at each question | `src/lib/sellers.ts`, `backend/src/sellers/sellers.service.ts` |
| Trade prices seen by others | Read for each person, never kept, and not in data for search engines | `src/auth/trade.ts` |
| Keys in this public repository | A check on every change. Records name a key and never hold it | `scripts/check_public_safe.py` |
| A harmful package | Exact versions. High-risk faults fail the checks | `pnpm-lock.yaml` |
| A break-in at the container | Read-only files, an ordinary user, no extra rights, a memory limit | `deploy/compose.yml`, `Dockerfile` |
| A harmful release | Only green commits of `main`; workflows have only the rights they need; production needs a person | `.github/workflows/` |

## Whom a limit counts

Only an address that the visitor can't write counts (`src/lib/visitor-address.ts`):

| Set-up | Who says it |
|---|---|
| A website in front, with an edge key | The Worker, in `x-client-ip`. The key proves it is the Worker |
| The shop on its own host name, with `ADDRESS_FROM=router` on the server | Our router, which adds the caller itself. When the caller is one of Cloudflare's own networks, Cloudflare's name for its visitor |
| Neither, or the router can't see who called | Nobody. Then nobody is limited, because all customers would share one count and stop each other. The log says `visitor_unknown` |

- `deploy/compose.yml` sets `ADDRESS_FROM`. Set it only where every request comes through a router that adds the caller to `x-forwarded-for`, and no port of the shop is open beside it.
- **The limits are high on purpose.** Phone networks in Ghana put very many customers behind one address, so a limit made for one person would stop them all. The numbers and their reasons are in `src/lib/visitor-limits.ts`.
- **All copies count together when they share a store:** `LIMITS_URL=redis://…` names a Redis, or a program that speaks its language (`src/lib/shared-count.ts`). It holds for forms, searches, the newsletter, questions to the shop, wishes, requests for a price, and the tries with a phone number at an old order. **Without it each copy counts for itself,** in memory: right for one or two copies, and a restart starts again. Set it before more than two copies answer at the same time.
- **The store never decides whether the shop is open.** Every copy goes on counting by itself, and the stricter count holds. When the store is away, hangs (over 0.2 seconds) or answers nonsense, each copy uses its own count, asks again after 5 seconds, and says `limits_store_failed` in the log. `limits_shared` says that the connection stands.
- **What is in the store:** a number under a name that nobody can read back (HMAC with `SESSION_SECRET`), for a minute, an hour or a day. No internet address, no email, nothing about a shop. Every copy needs the same `SESSION_SECRET`; staging and production have different ones and so never meet. Nothing there needs a backup. Give the store a password or a network of its own, a limit of memory, and no open port.
- **Counted in each copy on purpose:** how much is being sent to it at once and how many pages it draws at once, because they protect that copy's own memory and processor.
- Cloudflare's networks are written in the code. Compare them with [its list](https://www.cloudflare.com/ips/) at each review of the documents.
- An edge key is the stronger proof. A shop behind a Worker needs one.

## Sign-in

AccessLobby holds passwords, the second step and email changes. The shop holds an encrypted cookie for about 15 minutes and asks again every 30 seconds while the person does something. Why the shared host name matters, and what follows from it: [sign-in](../architecture/SIGN-IN.md#how-it-fits-together).

Staff sign in the same way. Signing in gives no access by itself.

## Personal data

| Data | Why | Where it stays | How long here |
|---|---|---|---|
| Name, phone, email, delivery address | To deliver an order | Medusa, then ERPNext | Passes through |
| What was ordered | same | Medusa, ERPNext | Passes through |
| The same, shown in the dashboard to the shop's own order staff and owner (off) | To look after an order | Medusa. The brand's owner can download a file, and is then responsible for it | Passes through, never cached |
| Fingerprint of an order's id, once an order email went out (off) | So that nobody gets two | A folder on the shop's server | A day |
| An order's number in Medusa, while its email couldn't be handed to the back end (off) | To try again | The same folder | Until it is done, 12 hours at most |
| An order email with its address and private link, handed to the back end (off) | To send it | The back end's database | Until it went out, was refused or is 12 hours old. Then only the order's number, the times and how it ended. **Whoever holds `SETTINGS_KEY` can then send emails from the shops' own addresses** |
| Which goods somebody wants to return, why, and their note (off) | So that staff can answer | The shop's own mailbox | Passes through; 15 minutes in an encrypted cookie in their own browser if it could not be sent. Its fingerprint, a day |
| Name, email or phone, and what somebody writes on the [help page](../architecture/CUSTOMER-SUPPORT.md) (off) | So that staff can answer | The shop's own mailbox | Passes through; 15 minutes in an encrypted cookie in their own browser if it could not be sent. Its fingerprint, a day. The email or number, a day in memory to count messages |
| The same, with staff's answers and notes, for a shop that keeps them in the dashboard (off) | So that every colleague sees who waits and what was said | The dashboard's database, or [the back end's](../architecture/BACK-END.md#how-what-customers-ask-is-switched) once that is switched on. Who opened one stands in the shop's history | Until the shop's owner deletes it. How long is for the owner to decide |
| The address and text of a staff answer that the back end emails (off) | To send it | The back end's database | Until 7 days after the last try. Then only which message it was, when and how it ended |
| Name, email or phone, town, and what somebody [asks for that the shop doesn't have](../architecture/ASKED-FOR.md) (off) | To buy it together for everybody who asked, and to tell them | The dashboard's database, as above. Whoever only buys sees what and how many, and no name. ERPNext gets the goods, how many, the towns and the day, and no name or contact | As above. The fifteen-minute cookie too |
| Name, business, tax number, email, phone, town and note of somebody who asks for a price, and the goods (off) | So that the sales team can answer | The shop's own mailbox | Passes through; 15 minutes in an encrypted cookie in their own browser if it could not be sent. Its fingerprint, a day |
| Name and tax number of the business an order is for (off) | So that the invoice names it | Medusa, on the basket and order | As long as the order |
| Name, company, phone and address for a delivery, shown to the seller whose goods it is and to the store's people (off) | So that they can send the goods | Medusa. [The page](../architecture/ORDER-PARTS.md#the-pages) asks for them each time. No email, and nothing about other sellers' goods | Passes through. It isn't shown any more once the order is closed or cancelled |
| What a customer writes about goods they send back, and how the goods are (off) | So that the seller can decide | The back end's database. The seller and the store's people read it | The words: until 180 days after the return ended |
| Card and Mobile Money details | To pay | Paystack only. The shop never sees them | Never |
| The name on a [business's receiving account](../architecture/RECEIVING-ACCOUNTS.md), the bank and the last four digits (off). A trader's own name is personal data | So that a person sees whose account it is before money goes there | The back end's database. The whole number goes to Paystack once and is kept nowhere | As long as the account is on record |
| Person number from AccessLobby, name, email | To know who is signed in | Encrypted cookie | About 15 minutes |
| In which way and when a customer started or stopped using their account in a shop | To respect their choice and the shop's rules | Their customer record in Medusa, one entry for each shop | Passes through; up to a minute in memory |
| Business name, contact, phone, town, tax number, from a request for trade prices (off) | So that the sales team can decide | ERPNext | Passes through; 15 minutes in memory if it could not be sent. With `trade` the back end's database keeps it until the shop's owner deletes it. How long is for the owner to decide |
| Stars, words and the name a customer chose for a review (off) | To show it to other customers | The dashboard's database, and the shop's memory and copy file once approved. No email, phone, address or order number | Until the customer or the owner deletes it |
| Pictures in a dispute (off) | To see what is wrong with the goods | The back end's database, drawn again without place and camera. [Who sees them](../architecture/DISPUTES-AND-RATINGS.md#pictures) | 90 days after the end of the dispute |
| What a customer, a seller and staff write in a dispute, the amounts, and the stars and words about a seller (off) | To decide it, and to show ratings to other customers | The back end's database, with the order's number and no name, email or phone of the customer. Emails about it pass through the queue of `messages`, which empties address and words after 7 days | A rating until its customer deletes it. For disputes no limit is set yet: decide one before a real seller joins |
| The name, country and email address of [a business that asks to join](../architecture/ASKING-TO-JOIN.md), and what it sells (off) | To answer it | The back end’s database | 90 days, or 30 days after the answer |
| Email address for the newsletter (off) | To send it, after the person confirmed | Our list software, with the country, language and day | Passes through; encrypted in the link for 3 days |
| Visitor's internet address, or the network of an IPv6 one | To limit floods of forms and searches | Memory | A minute or somewhat more |
| That somebody was asked to wait a moment, when too many came at once. Only the figure 1, the same for everybody | To let them in next time | Cookie in their own browser | 30 minutes |
| Saved, compared and looked-at products | For the customer | Their own browser | Until they clear it |
| A page view (off): page, country, region, city, device, language, the website somebody came from | To know what people look at and where they come from | The company's own Umami, without a name, cookie or internet address ([what exactly](../architecture/VISITORS.md#what-umami-is-told)) | 25 months; the visitor's number changes every day |
| Which campaign link brought a customer, and when it was opened (off) | So that the shop knows which marketing leads to orders | Signed cookie in their own browser; then on the basket and order in Medusa | As many days as the shop says, 90 at most ([how](../architecture/CAMPAIGNS.md)) |
| Which referral link brought a customer, and when it was opened (off) | So that whoever sent them can be rewarded | Signed cookie in their own browser; then on the basket and order in Medusa | As many days as the shop says, 90 at most ([how](../architecture/REFERRALS.md)) |
| Speed of a visit | To make the shop faster | A log line without the person | As long as the log |
| Words of a search that found nothing (off) | To know what customers miss | The dashboard, as totals of a day. Emails, long numbers and sentences are dropped; [a name alone can't be recognised](../architecture/MEASURING.md#what-never-leaves-the-shop), so staff see only words searched three times. The back end does the same once it keeps them | 90 days |
| A referral partner's name, email and staff's note (off) | To know whose code it is, and that a partner's own orders don't count | The dashboard's database, or [the back end's](../architecture/REFERRALS.md#kept-by-the-back-end) once that is switched on. The history names the code, never the person | Until staff delete the partner |
| Who wrote down what a campaign cost (off) | So that a wrong entry can be asked about | The back end's database, as the staff member's number without a name | As long as the entry |
| Who sells in a store: contact person, address, email, phone, registration and tax number, the name of whoever applied or agreed (off) | To know whom the store lets sell, and to reach them | [The back end's](../architecture/SELLERS.md) database. No bank account. The history names only a number | Planned: how long after a place is closed. The law on business records decides, so a lawyer is asked |
| Name and person number of whoever works for a business, a store or a seller, and for an invitation who made it and their note of whom it is for (off) | So that those who decide about the people there know who may do what | The back end's database | A person: until their access is taken away. An invitation: 30 days after its end, cleared when that business makes its next one |
| Staff's name, email, person number and changes | Who changed what | The dashboard's database | Until the owner removes them |

A shop can show [how many pieces were sold and how many people look at a product now](../architecture/TRUST-AND-SERVICE.md). Both are bare counts: no cookie, no address, no customer.

There is no advertising and no tracking by others in the code today. Two ways of counting are built: [totals of a day](../architecture/MEASURING.md) of the steps from a visit to an order, which say nothing about a person and are off for every shop, and our own [visitor statistics](../architecture/VISITORS.md), which are on for the staging shop at `/intl` since 24 December 2026 and off for every live shop. Neither puts anything on the visitor's device, and the privacy page must name each before it is switched on. So no cookie banner was built. Cloudflare, which carries the websites, can add its own visitor figures; that is a setting there, not code here, and a shop's privacy page must name it while it is on. Its counter reports the address of the page, so our code keeps it off the two pages whose address is itself a key: a private order link and the newsletter's confirming link (`no-transform` in `src/proxy.ts`, which tells Cloudflare to add nothing). **When somebody adds advertising or another counter,** that changes: ask first about consent and the law of each country.

## Secrets

- Typed by the owner on the server or in GitHub's settings. Never in a file, issue, chat or log.
- One for each purpose and environment. Staging's are never production's.
- When somebody who knew one leaves, or it may have been seen: replace it. [How to put a new one in](../runbooks/HOSTING.md#a-new-setting-such-as-the-customer-sign-in-key).

## Rules for a change

1. Money, sign-in or customer data: a test on the real Medusa or the stand-in AccessLobby, and the owner's yes.
2. A new outside address: name it in the security policy as narrowly as possible, and say why in the pull request.
3. New personal data: a row in the table above, and the shortest time that works.
4. A new form: POST, the shop's own address only, and an answer that is a redirect.
5. A new log line: no name, email, address, cookie or key.

## Not done

**RECOMMENDED**, in this order:

1. Require green checks and a pull request for `main` in GitHub's settings.
2. Turn on GitHub's own scanning for secrets and package faults, and private reports of weaknesses.
3. A privacy page for each shop, and before customers order an answer to "please delete my data". [Our own part of it](../architecture/ONE-PERSONS-DATA.md) is built and off. Medusa's and ERPNext's teams have to agree to theirs, and a lawyer to [what stays](../architecture/ONE-PERSONS-DATA.md#what-a-lawyer-has-to-confirm).
4. A test by somebody outside, before the shop takes much money.
5. An inventory of packages (SBOM) and signed images with each release.

The laws that apply, such as Ghana's Data Protection Act and the rules of countries customers live in, need a lawyer's reading. **UNKNOWN** here.

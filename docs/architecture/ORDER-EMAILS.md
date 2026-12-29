# Order emails

**Built, and switched off in every shop.** A customer gets one email when an order is placed, and one when it is [ready to collect](#ready-to-collect). A shop can also tell them when it is [paid by hand, sent, cancelled or paid back](#paid-sent-cancelled-paid-back). Medusa tells the shop what happened, and the shop writes the email ([request M9](../plan/REQUESTS-TO-TEAMS.md)). Tested with CETECH Medusa's real code and a pretend mail service. It has never sent a real email.

## How it works

1. Medusa makes the order. It can then send a short signed notice to `<the shop's address>/order-placed`, with the order's id and no details of the customer. It has the form and signature of the notice it already sends to the Commerce Bridge.
2. The shop checks the signature and that the notice is less than five minutes old. It reads the order from Medusa, with the shop and language it was made in.
3. It writes one email with the order's number, products and totals, and hands it to the mail service.

The same email also goes out when a customer comes back from paying, without any notice. Whichever comes first sends it, and the other finds it done. On this way only an order less than ten minutes old gets one, so a page opened again later sends nothing.

The notice still matters, because a customer may pay and close the browser. Paystack then tells Medusa, the order is made, and no page of the shop ever sees it.

## What it promises

| | |
|---|---|
| An order is never lost or delayed | Medusa has made the order before the shop hears of it. No page waits for an email |
| Never the same email twice | An order is marked before sending, where both copies of the shop see it. Medusa is asked to try again only when the mail service said no or was never reached. When the line drops after the message was handed over, nobody can know, so it is not sent again |
| Little is kept | A fingerprint of the order's id, on the shop's server, for a day. No address, no email text, and no address in the log |
| The email says little | No postal address, no phone number, and the email about a new order never says "paid": a Mobile Money order is placed before it is paid |

Two limits to know:

- **An email can be missing.** Medusa tells of a new order three times within seconds and then stops (its other notices come again for about a day), and without its notice somebody who closes the browser gets none. The order page therefore still asks people to write down their number.
- **An email is lost when a copy of the shop stops in the middle of sending it.** Nobody can know whether it went out, so it is not sent again.

**Mobile Money sent by hand.** That order isn't paid when it is made, so its one email says so and leads to [the page that shows how to pay](MOBILE-MONEY-BY-HAND.md). When staff confirm, a second email says so, where the shop has [`news`](#paid-sent-cancelled-paid-back); without it none follows.

## Ready to collect

A customer who picks an order up has to know when to come. The order's page says it, and this email tells them to look.

1. Staff set the goods aside and press "Ready to Collect" in ERPNext. The Commerce Bridge makes the fulfilment in Medusa, marked `cetech_ready_to_collect`.
2. Medusa sends the same kind of notice to the same address, with the topic `order.ready_to_collect` and the fulfilment's id.
3. The shop reads the order again and writes only if those goods are still set aside: not taken back, not handed over, and for an order that is picked up.

The email says which goods wait, where to come, and until when they are kept, if ERPNext said a day. **Where to come** is the store's address with its opening hours and the way there, in every language. It comes from the shop's own setting "Store" (`signals.place`), one address for each shop. Nothing from ERPNext or Medusa says where the goods stand, so when they wait anywhere else, staff must tell the customer. A shop without that setting names only the delivery choice, in English: fill it in before switching the email on. CETECH's live record has none yet (26 December); its staging records do. No prices. An order that is ready in two parts gets two emails. Medusa doesn't tell a shop which goods are in a fulfilment, so each email lists what is packed and not collected yet; when somebody also packed something by hand, it lists nothing and says that a part is ready.

**Medusa's notice** is in its January release ([their issue 67](https://github.com/WB-DevWorld/CETECH_Medusa/issues/67)), by their word on staging and production since 28 December 2026. It comes once `CETECH_ORDER_WEBHOOK_TOPICS` on their server names it; none is named there yet. **Tried on 29 December with their real message** on our own machine: goods set aside in the real ERPNext led to exactly one email, and so did a parcel that was sent, an order that was cancelled and money that was paid back (`tests/cycle`). Without the notice nothing is sent: staff tell the customer, as before.

## Paid, sent, cancelled, paid back

**Built, off in every shop.** Tested with the real code of Medusa's January release and a pretend mail service. A shop has these emails when its record says `"news": true` in `orderEmails`, and Medusa names the topics. Without `news` the shop takes such a notice and does nothing.

| Medusa's topic | The email says | None goes out |
|---|---|---|
| `order.paid` | The payment is confirmed | For every order that was paid as it was made: its first email went out at that moment. So it is for Mobile Money that staff confirm |
| `order.sent` | It is on its way, or a part of it; which goods and how many; each tracking number, with a link only when it begins with `https://` or `http://` | When the parcel was taken back or has arrived, or the customer picks the order up |
| `order.canceled` | It is cancelled, and what became of the money: nothing was paid; how much was paid back; or that not all of it is back yet. For Mobile Money by hand that was never confirmed: "If you sent money, please tell us", because staff may not have found it | |
| `order.refunded` | How much was paid back for this order so far | |

- **The shop believes Medusa's data and not the notice.** It reads the order again. When the order doesn't show yet what the notice says, the shop answers 503 and Medusa tells it again.
- **When staff chose not to tell the customer** (`no_notification`), nothing goes out, about goods to collect either.
- **Never twice:** each parcel, payment and refund has its own mark, kept for a day like [the others](#where-the-marks-are). Medusa stops asking after about a day too.
- **A tracking number is only in the notice.** Medusa gives it to no shop later. The order's page therefore doesn't show it. While an email waits to be handed to [the back end](#sent-by-the-back-end), its note holds the number.
- **"So far" for refunds** is the sum, because Medusa gives a shop the sum and not each refund. Two refunds within a minute may therefore both name the same sum.

## Where the marks are

In a folder on the server, a volume that both copies share. It outlives a restart and a release, and only one copy can make a mark. `deploy/render.mjs` adds the volume and `ORDER_EMAIL_MARKS` as soon as a shop's record has `orderEmails`; until then nothing about it is on the server. When the folder can't be written, no email goes out and the log says why. Without the setting, as in development, the marks are in memory and a restart forgets them.

**Why not in Medusa.** Read in Medusa 2.24.0's code, not tried: the shop's key can change a basket's `metadata`, but can't say "only if nobody did yet", so two copies could both find no mark. The same call also works out the basket's prices again, and we never change a basket that has been paid. Several servers would need [request M13](../plan/REQUESTS-TO-TEAMS.md).

## The private link

**Built.** A guest can come back to an order from any browser, with the link on the order page and in the email. It works without the email switched on.

| | |
|---|---|
| The page shows | Order number, day, payment, products, totals, seller. "On its way" and the like only once Medusa has such a state: nobody sends one yet, so the page doesn't say "not sent" |
| It never shows | Name, address, phone number, email, or a discount code (only what it took off). The shop doesn't ask Medusa for them |
| The link | Made in `src/lib/order-link.ts`, with a key from `SESSION_SECRET`. It works for one order in one shop. A changed link, another shop's and one that is too old all get the same words |
| It ends | Half a year after the order, or when `SESSION_SECRET` changes |
| Copies | Never kept by a browser, a CDN or the offline app, and closed to search engines |

**Why it is encrypted and not only signed.** Medusa gives an order's address and phone number to anybody who has its long id and a shop's public key. So the id must not be readable in the link.

Somebody who has lost the link needs help from staff. Finding an order by its number and phone waits for Medusa's team ([request M10](../plan/REQUESTS-TO-TEAMS.md)).

## Sent by the back end

**Built and tested on one computer with a pretend mail service and made-up orders. Off everywhere.** It waits for the first paid test order and the owner's yes. The shop still writes both emails, word for word the same. It then gives them to [the back end](BACK-END.md), which sends them, tries again later and never sends one twice.

1. The shop hands the finished email to the dashboard at `/mails`, with `SETTINGS_KEY`. The dashboard passes it to the back end and keeps nothing.
2. The back end answers `kept` once the email is in its database. Only then does Medusa hear that its notice was dealt with. The same email may come again: it is kept once and sent once.
3. The worker sends it from the shop's own address, within seconds.

| When | What happens |
|---|---|
| The dashboard or the back end is away, or refuses | The shop **never** sends the email itself, because two could go out. It notes what it owes and [asks again by itself](#nothing-is-forgotten), every minute. Medusa is told to ask again too, as today |
| The mail service says "later", or doesn't take the password | The back end tries again after 2, 4, 8 … minutes, and at least once an hour |
| It is 12 hours old and still not sent, wherever it waits | It never goes out (`order_email_too_old` at the shop, `message_too_old` at the back end). The hours count from when the shop first wanted to send it |
| One shop has many emails waiting | The shops take turns, one email each |
| The mail service says "never" | It is not tried again |
| Nobody knows whether it went out | It is not sent again |
| The back end has no sender for the shop | It refuses and keeps nothing. The shop's log says so |

**What is kept.** Address, subject and words, with the private link in them, are deleted in the same step that notes that the email went out, was refused or is unsure. After a crash or at 12 hours that takes up to another hour. What stays is the order's number in Medusa, the times and how it ended. No log holds an address or words.

### Nothing is forgotten

Medusa asks only three times within seconds, and nobody asks again for a customer who comes back from paying. So a shop whose emails go to the back end writes a small note **before** its first try, and removes it when the back end has the email. Every minute (`ORDER_EMAILS_AGAIN_SECONDS`) it tries again what is still noted, also after a restart, for 12 hours. It reads the order from Medusa anew each time.

- **The notes** stand in the same folder as [the marks](#where-the-marks-are) and end in `.owed`. A note holds the shop, the order's number in Medusa, which goods stand ready or what else happened (with a parcel's tracking number), the sales channel and the time. Nothing of the customer.
- **Two copies of the shop** can try the same note. The mark and the back end's own key make it one email.
- **One shop's fault doesn't hold up others:** after two that fail, the rest of that shop waits for the next minute.
- **What is still lost:** an order that the shop never heard of, because Medusa's notice never came and the customer closed the browser. And everything noted, if the server's disk is lost.

**Switch on,** in this order:

1. **The back end:** a sender for the shop in `MAIL_SENDERS` and `MAIL_PASSWORDS` ([how](CUSTOMER-SUPPORT.md)). `HELP_LINK_KEY` isn't needed for this; with it, staff's answers go out from there too. Copy name, sender, reply address and mail service from the shop's record exactly, or the emails look different.
2. **The way in:** `mail` in the dashboard's `BACKEND_PARTS`, beside `BACKEND_URL` and `BACKEND_KEY`.
3. **The shop:** its id in `ORDER_EMAILS_BY_BACKEND` on the shop's server, several with commas. Its `orderEmails` stays as it is: the notice's key is in it, and the emails to staff still go out from the shop. Look for `order_email_handed_over` in the shop's log.

**Go back** the other way round: take the shop out of `ORDER_EMAILS_BY_BACKEND` first, and leave the sender on the back end for 12 hours, so that what waits there still goes out. An email that was handed over without an answer isn't sent by the shop afterwards either (`order_email_unsure`). That holds for a day, as long as the marks do. An older release of the shop doesn't know this.

Emails to staff about a customer's form (help, returns, prices) still go out from the shop itself.

## What the log says

`order_email_sent`, `order_email_handed_over` (the back end keeps it and sends it), `order_email_failed` (not sent by the shop, Medusa may try again), `order_email_refused` (the address does not exist), `order_email_unsure` (perhaps sent, never tried again), `order_email_skipped` (not this shop's order), `order_email_too_old` (never handed over within 12 hours), `order_emails_owed_failed` (the notes can't be read; tried again in a minute). Each names the shop and the order, and a `kind` when it is not about a new order: `ready`, `paid`, `sent`, `cancelled` or `refunded`.

## Switching it on

It needs the owner's yes, because customers get real emails.

1. **Medusa's notice, when it is there.** It is in their January release, by their word on staging and production since 28 December 2026, and off. It needs `CETECH_ORDER_WEBHOOK_URL` (`<the shop's public address>/order-placed`) and `CETECH_ORDER_WEBHOOK_SECRET` on their server, and `CETECH_ORDER_WEBHOOK_TOPICS` for everything but a new order: `order.paid,order.ready_to_collect,order.sent,order.canceled,order.refunded`. Until then leave `noticeKeyEnv` out: customers who come back from paying get the email, and the others don't.
2. **The mail service:** an address for the sender, for example `orders@`, with its own password. Not the account's API key, which opens every address. The domain must be ready for sending (DKIM, Return-Path, DMARC).
3. **The shop server's settings,** typed by the owner: the password, and the same secret as in step 1. Add them before the record changes.
4. **Both copies must already run a release with the marks' folder in its image,** so put this step in a later release than the one that brings this page. After it, look for a volume that ends in `order-email-marks` in Dokploy.
5. **The shop's record,** in the server's file, or in the dashboard under Connections, Order emails, for a shop in `SETTINGS_MAY_SELL` and with that shop's own password name ([the rules](PUBLISHED-SETTINGS.md#what-cant-go-wrong-for-customers)):

```json
"orderEmails": { "host": "smtp.example.com", "port": 465, "from": "orders@example.com", "passwordEnv": "ORDER_MAIL_PASSWORD", "noticeKeyEnv": "ORDER_NOTICE_KEY" }
```

   `"news": true` beside these adds [the four later emails](#paid-sent-cancelled-paid-back); in the dashboard it is the checkbox in the same place. The copies must run a release that knows it.

6. Try it on staging with your own address: one order in each language, one where the browser is closed right after paying, and one whose return page is opened again right after a restart. No second email may come. With `news`: send one parcel with a tracking number, cancel an order, and pay a part back.

To switch it off, remove the part.

## Taking it out

The [request to return something](BASKETS-AND-ORDERS-AGAIN.md#asking-to-return-something), the [help page](CUSTOMER-SUPPORT.md) and [asking for a price](BUYING-AS-A-BUSINESS.md#asking-for-a-price) use `post.ts`, `once.ts` and the settings here. Keep those, or take them out too.

Once something else sends the emails: delete `src/order-email/`, `dashboard/src/app/mails/`, `src/settings/order-email.ts`, `src/app/s/[storefront]/order-placed/`, the lines that name `orderEmails` or `order-placed`, the lines about the marks in `deploy/render.mjs`, `deploy/compose.yml` and the `Dockerfile`, `placedOrder` in `src/lib/medusa.ts` (`src/lib/order-link.ts` and its page stay: the order page uses them), two lines in `src/lib/settle.ts`, the two tests' parts and `tests/web/mail.mjs`, the package `nodemailer`, and this page.

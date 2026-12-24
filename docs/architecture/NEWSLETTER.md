# Newsletter sign-up

**Built, and hidden in every shop.** It shows once a shop's record has a `newsletter` part and the server has the key it names. It has been tested against a pretend mail service only, never a real one.

## How it works

1. A band above the footer, in every design, asks for an email address. It works without scripts.
2. The shop sends that address one email, with a link that works for three days. The shop stores nothing: the link holds the address, encrypted.
3. The link opens a page with a button. Mail programs open links by themselves, so only the button adds the person.
4. The mail service (Brevo) then holds the address, in this shop's own list, with the country, the language and the day of confirming. Staff write and send newsletters there.

**The list belongs to the mail service.** The shop and the dashboard keep no copy of it. A failure is logged without the address.

## Stopping

Brevo puts a link to stop in every newsletter, and never writes to somebody who used it. Stopping at one brand stops every brand in the same Brevo account. Somebody who signs up again comes back to that one brand only.

## Limits against abuse

| What | Limit |
|---|---|
| Emails to one address | 2 a day. The page gives the same answer after that, so it doesn't say who signed up |
| Tries by one visitor | 10 an hour, where the website in front names the visitor |
| Emails for one shop | `dailyLimit`, 100 a day unless the record says otherwise. `newsletter_full` in the log means it was reached |

Each server counts in its own memory, and a restart starts again. A hidden box catches simple robots.

## Switching it on for a shop

1. **The owner** makes the Brevo account, proves the sending domain there with DNS records, adds the sender's address, and makes an API key. The key goes only into server settings.
2. Run `BREVO_KEY=… node scripts/newsletter-setup.ts <shop name> <sender> <NAME>_NEWSLETTER_KEY`. It makes the shop's list and prints the part for the record. It emails nobody.
3. Type the key into the shop server's Environment tab under that name, **before** the record changes: a release refuses to start without a variable its record names.
4. Add the printed part to the shop's record and release. Try it with your own address first, on staging, with a list of its own.

A shop with a page called `privacy` or `privacy-policy` gets a link to it beside the form. Write that page before switching on.

A record from the dashboard can switch it on only for the shops in `SETTINGS_MAY_SELL`, as for sign-in. To switch it off, remove the part. The list stays in Brevo.

## Why Brevo

The ERPNext team already recommends it for that system's email. One key covers the confirming email and the lists, and there is no server to run. On 24 December 2026 its free plan allowed 300 emails a day for the whole account, with a "Sent with Brevo" mark. Only `src/newsletter/service.ts` and the set-up script know Brevo, so another service means changing those two.
